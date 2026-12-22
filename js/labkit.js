'use strict';
/* ---------- the traffic lab: the boxes, their limits, and the simulation. No page code in here, so tools/labtest.js can run it ----------
   A limit is either documented (s = [text, address]) or a careful estimate for small, simple requests (no s). The page says which one it is.
   Product: r, w = reads and writes per second for one CPU, or for one unit of a cloud service (man). gb = memory in GB that one CPU needs before it can work at full speed.
   one = uses a single CPU only. c = price per month of one unit. per = price of a million requests. l = usual answer time in ms. */
const LABKIT = (() => {
  const DOC = {
    ngx: ['NGINX measured 36,647 requests per second on 1 CPU and 74,192 on 2', 'https://blog.nginx.org/blog/testing-performance-nginx-ingress-controller-kubernetes'],
    apigw: ['AWS allows 10,000 requests per second per account and region at first', 'https://docs.aws.amazon.com/apigateway/latest/developerguide/limits.html'],
    cf: ['AWS allows 250,000 requests per second per distribution at first', 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cloudfront-limits.html'],
    lambda: ['AWS allows 1,000 runs at the same time at first, and ten requests per second for each of them', 'https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html'],
    redis: ['The Redis documentation shows about 180,000 simple writes per second in one run. We use a careful 100,000', 'https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/benchmarks/'],
    ddb: ['AWS allows 40,000 read and 40,000 write units per second and table at first', 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/ServiceQuotas.html'],
    span: ['Google names 22,500 reads or 3,500 writes per second for one node', 'https://docs.cloud.google.com/spanner/docs/performance'],
    s3: ['AWS names at least 5,500 reads or 3,500 writes per second for each folder (prefix)', 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html'],
    gcs: ['Google names about 5,000 reads and 1,000 writes per second for a new bucket', 'https://docs.cloud.google.com/storage/docs/request-rate'],
    fifo: ['AWS names 300 calls per second, or 3,000 messages in packs of ten', 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html'],
    sqs: ['AWS calls it nearly unlimited', 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html'],
    kin: ['AWS names 1,000 records per second for each shard', 'https://docs.aws.amazon.com/streams/latest/dev/service-sizes-and-limits.html'],
    kafka: ['Worked out from a test by Confluent, who sell Kafka: 605 MB per second on three machines', 'https://www.confluent.io/blog/kafka-fastest-messaging-system/'],
    stripe: ['Stripe allows 100 requests per second per account', 'https://docs.stripe.com/rate-limits'],
    fcm: ['Google allows 600,000 messages per minute and project', 'https://firebase.google.com/docs/cloud-messaging/throttling-and-quotas'],
    etcd: ['The etcd project measured about 44,000 small writes per second on three machines with 8 CPUs each', 'https://etcd.io/docs/v3.5/op-guide/performance/'],
    kc: ['Keycloak plans one CPU for 120 tokens per second, and only 15 password logins', 'https://www.keycloak.org/high-availability/multi-cluster/concepts-memory-and-cpu-sizing']
  };
  const GROUPS = [['src', 'Where requests come from'], ['net', 'Network and traffic'], ['run', 'Programs'], ['data', 'Data'], ['msg', 'Messages'], ['out', 'Other companies'], ['ops', 'Control and watching']];
  const P = (n, r, w, o = {}) => ({ n, r, w, ...o });
  /* m = how requests go on: src makes them, split sends each to one box, call asks every connected box, pass hands on, mem answers from memory and asks on for the rest, queue keeps them, store and end keep them */
  const TYPES = {
    users: { n: 'Users', g: 'src', ic: 'user', m: 'src', d: 'People who send requests. Set here how many per second.', o: { rps: 1000, read: 90 } },
    bots: { n: 'Attackers', g: 'src', ic: 'bot', m: 'src', d: 'Machines that flood you with useless requests.', o: { rps: 20000 } },
    things: { n: 'Devices', g: 'src', ic: 'chip', m: 'src', d: 'Phones, sensors or servers that send values all the time.', o: { rps: 5000, read: 0 } },
    timer: { n: 'Timer', g: 'src', ic: 'clock', m: 'src', d: 'Starts jobs at fixed times.', o: { rps: 100, read: 0 } },

    dns: { n: 'DNS', g: 'net', ic: 'globe', m: 'split', d: 'Turns a name into an address, and can send people to another region when one fails.', l: 2, p: { r53: P('Amazon Route 53', 1e6, 1e6, { man: 1, per: .4 }), cfd: P('Cloudflare DNS', 1e6, 1e6, { man: 1, per: .1 }) } },
    cdn: { n: 'CDN', g: 'net', ic: 'globe', m: 'mem', d: 'Keeps copies of files close to the user. Only misses travel further.', l: 15, o: { hit: 90 }, p: { cf: P('Amazon CloudFront', 25e4, 25e4, { man: 1, per: 1, s: DOC.cf }), cfl: P('Cloudflare', 1e6, 1e6, { man: 1, per: .5 }), ak: P('Akamai', 1e6, 1e6, { man: 1, per: 1.2 }) } },
    shield: { n: 'Attack shield', g: 'net', ic: 'lock', m: 'pass', d: 'Throws away the requests of attackers before they reach you (WAF, DDoS protection).', l: 2, o: { block: 98 }, p: { cfl: P('Cloudflare', 2e6, 2e6, { man: 1, per: .3 }), waf: P('AWS WAF and Shield', 1e6, 1e6, { man: 1, per: .6 }) } },
    lb: { n: 'Load balancer', g: 'net', ic: 'lb', m: 'split', re: 2, d: 'Shares requests between equal servers and leaves out broken ones.', l: 1, o: { cpu: 2, ram: 2, algo: 'rr' }, p: { ngx: P('NGINX', 37000, 37000, { gb: .5, s: DOC.ngx }), ha: P('HAProxy', 40000, 40000, { gb: .5 }), alb: P('AWS load balancer', 2e5, 2e5, { man: 1, c: 25, per: .3 }) } },
    gate: { n: 'API gateway', g: 'net', ic: 'gate', m: 'split', d: 'One front door: checks the caller and sends each request to the right service.', l: 5, o: { cpu: 2, ram: 4 }, p: { kong: P('Kong', 6000, 6000, { gb: 1 }), ngx: P('NGINX', 30000, 30000, { gb: .5 }), aws: P('Amazon API Gateway', 1e4, 1e4, { man: 1, per: 1, s: DOC.apigw }) } },
    limit: { n: 'Rate limiter', g: 'net', ic: 'filter', m: 'pass', d: 'Refuses requests above a fixed number, so that the rest is safe.', l: 1, o: { cpu: 2, ram: 2, max: 10000 }, p: { redis: P('Counter in Redis', 5e4, 5e4, { gb: 1 }) } },
    breaker: { n: 'Circuit breaker', g: 'net', ic: 'plug', m: 'pass', d: 'Stops asking a broken service for a while and gives a simple answer instead.', l: 0, o: { cpu: 2, ram: 2 }, p: { lib: P('Inside your program', 1e5, 1e5, { gb: 1, free: 1 }) } },
    route: { n: 'Shard router', g: 'net', ic: 'lb', m: 'split', d: 'Knows which part of the data lives on which machine.', l: 1, o: { cpu: 2, ram: 2 }, p: { own: P('Router', 25000, 25000, { gb: 1 }) } },

    server: { n: 'Server', g: 'run', ic: 'server', m: 'call', scale: 1, d: 'Your program. It asks all connected boxes for what it needs.', l: 8, o: { cpu: 2, ram: 2, x: 1, work: 'light', pool: 10 }, p: { go: P('Go', 5000, 5000, { gb: .5 }), java: P('Java, Spring Boot', 4000, 4000, { gb: 1 }), node: P('Node.js', 2500, 2500, { gb: .75 }), py: P('Python, Django', 600, 600, { gb: .75, l: 20 }) } },
    ws: { n: 'Live server', g: 'run', ic: 'wave', m: 'call', scale: 1, d: 'Holds an open line (WebSocket) to each user and passes on messages at once.', l: 3, o: { cpu: 2, ram: 4, x: 1 }, p: { go: P('Go', 15000, 15000, { gb: 2 }), node: P('Node.js', 8000, 8000, { gb: 2 }) } },
    fn: { n: 'Function', g: 'run', ic: 'fn', m: 'call', d: 'Code that the cloud starts for each request (serverless). It grows alone up to the limit of your account.', l: 60, o: { x: 1 }, p: { lam: P('AWS Lambda', 1e4, 1e4, { man: 1, per: .6, u: 'Thousands of runs at once', s: DOC.lambda }) } },
    worker: { n: 'Worker', g: 'run', ic: 'gear', m: 'call', scale: 1, d: 'Takes jobs from a queue and does the slow work.', l: 100, o: { cpu: 2, ram: 4, x: 1 }, p: { small: P('Small jobs, such as saving or counting', 1000, 1000, { gb: 1, l: 5 }), mail: P('Medium jobs, such as an e-mail', 100, 100, { gb: 1, l: 30 }), pic: P('Pictures, 0.2 seconds each', 5, 5, { gb: 1, l: 200 }), run: P('Heavy jobs, 1 second each', 1, 1, { gb: 1, l: 1000 }) } },
    flow: { n: 'Stream job', g: 'run', ic: 'flow', m: 'call', scale: 1, d: 'Counts and joins events while they arrive.', l: 20, o: { cpu: 4, ram: 16, x: 1 }, p: { flink: P('Apache Flink', 20000, 20000, { gb: 4 }), spark: P('Spark Streaming', 15000, 15000, { gb: 4, l: 1000 }) } },
    gpu: { n: 'AI model', g: 'run', ic: 'spark', m: 'call', scale: 1, d: 'Runs a model on graphics cards. By far the slowest and most expensive box.', l: 2500, o: { x: 1 }, p: { llm: P('Language model, one GPU', 5, 5, { u: 'GPUs', c: 1800 }), emb: P('Text to vectors, one GPU', 1000, 1000, { u: 'GPUs', c: 700, l: 15 }) } },
    media: { n: 'Media server', g: 'run', ic: 'wave', m: 'call', scale: 1, d: 'Passes sound and picture between people (SFU, TURN).', l: 5, o: { cpu: 4, ram: 8, x: 1 }, p: { sfu: P('Video router, packs of video', 20000, 20000, { gb: 1 }) } },
    auth: { n: 'Login service', g: 'run', ic: 'lock', m: 'call', scale: 1, d: 'Finds out who the user is and hands out tokens.', l: 40, o: { cpu: 4, ram: 8, x: 1 }, p: { kc: P('Keycloak', 120, 120, { gb: 1, s: DOC.kc }), jwt: P('Only checks signed tokens', 8000, 8000, { gb: .5, l: 1 }) } },

    sql: { n: 'SQL database', g: 'data', ic: 'db', m: 'store', d: 'Tables with exact rules. Reading is cheap, writing is about five times more expensive.', l: 5, conn: 1, o: { cpu: 2, ram: 8 }, p: { pg: P('PostgreSQL', 5000, 1000, { gb: 4, k: 2 }), my: P('MySQL', 5000, 1000, { gb: 4, k: 2 }), aur: P('Amazon Aurora', 5000, 2000, { gb: 4, k: 3 }), span: P('Google Spanner', 22500, 3500, { man: 1, c: 650, u: 'Nodes', s: DOC.span }) } },
    copy: { n: 'Read copy', g: 'data', ic: 'db', m: 'store', rep: 1, d: 'A copy of a SQL database that only answers reads. Connect the main database to it, and your servers too.', l: 5, conn: 1, o: { cpu: 2, ram: 8, x: 1 }, p: { pg: P('PostgreSQL', 5000, 5000, { gb: 4, k: 2 }), my: P('MySQL', 5000, 5000, { gb: 4, k: 2 }) } },
    pool: { n: 'Connection pooler', g: 'data', ic: 'filter', m: 'pass', d: 'Shares a few open lines to the database between many servers.', l: 1, o: { cpu: 2, ram: 2 }, p: { pgb: P('PgBouncer', 20000, 20000, { gb: .5 }), prx: P('Amazon RDS Proxy', 1e5, 1e5, { man: 1, c: 60 }) } },
    nosql: { n: 'NoSQL database', g: 'data', ic: 'db', m: 'store', d: 'Finds a record by its key and grows by adding machines.', l: 5, o: { cpu: 4, ram: 16, x: 1 }, p: { ddb: P('Amazon DynamoDB', 40000, 40000, { man: 1, per: .3, u: 'Limit, times 40,000', s: DOC.ddb }), mongo: P('MongoDB', 4000, 1500, { gb: 4, k: 2 }), cas: P('Cassandra', 2500, 4000, { gb: 4, k: 1.5 }) } },
    cache: { n: 'Cache', g: 'data', ic: 'cache', m: 'mem', soft: 1, d: 'Keeps popular answers in memory, so the database is asked less often.', l: 1, o: { cpu: 2, ram: 4, x: 1, hit: 90 }, p: { redis: P('Redis', 1e5, 1e5, { one: 1, k: 1.5, s: DOC.redis }), mem: P('Memcached', 1e5, 1e5, { gb: 1, k: 1.5 }) } },
    blob: { n: 'Object storage', g: 'data', ic: 'file', m: 'store', d: 'Holds files of any size: photos, videos, backups.', l: 40, o: { x: 1 }, p: { s3: P('Amazon S3', 5500, 3500, { man: 1, per: .5, u: 'Folders (prefixes)', s: DOC.s3 }), gcs: P('Google Cloud Storage', 5000, 1000, { man: 1, per: .5, u: 'Buckets', s: DOC.gcs }) } },
    search: { n: 'Search index', g: 'data', ic: 'search', m: 'store', ro: 1, d: 'Finds documents by their words. It is filled from a database or a queue.', l: 25, o: { cpu: 4, ram: 16, x: 1 }, p: { es: P('Elasticsearch', 500, 2000, { gb: 4, k: 1.5 }), os: P('OpenSearch', 500, 2000, { gb: 4, k: 1.5 }) } },
    vector: { n: 'Vector index', g: 'data', ic: 'search', m: 'store', ro: 1, d: 'Finds texts or pictures with a similar meaning.', l: 20, o: { cpu: 4, ram: 16, x: 1 }, p: { qd: P('Qdrant', 300, 1000, { gb: 4, k: 1.5 }), pgv: P('PostgreSQL with pgvector', 100, 300, { gb: 4, k: 2 }) } },
    tsdb: { n: 'Time-series store', g: 'data', ic: 'chart', m: 'store', d: 'Made for values with a time, such as temperatures or server load.', l: 20, o: { cpu: 4, ram: 16, x: 1 }, p: { inf: P('InfluxDB', 100, 25000, { gb: 4, k: 1.5 }), ts: P('TimescaleDB', 200, 15000, { gb: 4, k: 1.5 }) } },
    ware: { n: 'Data warehouse', g: 'data', ic: 'chart', m: 'store', d: 'Answers large questions about all data. Few, slow questions, never single users.', l: 2000, o: { cpu: 8, ram: 32, x: 1 }, p: { ch: P('ClickHouse', 20, 50000, { gb: 4, l: 300 }), bq: P('Google BigQuery', 100, 1e5, { man: 1, c: 400 }) } },
    graph: { n: 'Graph database', g: 'data', ic: 'graph', m: 'store', d: 'Follows connections, such as friends of friends.', l: 15, o: { cpu: 4, ram: 16, x: 1 }, p: { neo: P('Neo4j', 800, 200, { gb: 4, k: 2 }) } },

    queue: { n: 'Message queue', g: 'msg', ic: 'queue', m: 'queue', each: 'one', d: 'Keeps jobs until a worker has time. Each job goes to one worker.', l: 5, o: { cpu: 2, ram: 4 }, p: { rmq: P('RabbitMQ', 15000, 15000, { gb: 2, keep: 5e5 }), sqs: P('Amazon SQS', 1e6, 1e6, { man: 1, per: .4, s: DOC.sqs }), fifo: P('Amazon SQS FIFO', 300, 300, { man: 1, per: .5, u: 'Groups', s: DOC.fifo }) } },
    stream: { n: 'Event stream', g: 'msg', ic: 'stream', m: 'queue', each: 'all', d: 'A log of events that is kept. Every connected reader gets all of them, at its own speed.', l: 5, o: { cpu: 4, ram: 16, x: 3 }, p: { kafka: P('Apache Kafka', 25000, 25000, { gb: 4, s: DOC.kafka }), kin: P('Amazon Kinesis', 1000, 1000, { man: 1, c: 11, u: 'Shards', s: DOC.kin }) } },
    cdc: { n: 'Change reader', g: 'msg', ic: 'flow', m: 'call', d: 'Follows the log of a database and passes on every change (CDC).', l: 50, o: { cpu: 2, ram: 4 }, p: { deb: P('Debezium', 5000, 5000, { gb: 2 }) } },

    pay: { n: 'Payment provider', g: 'out', ic: 'card', m: 'end', d: 'Another company that charges the card.', l: 600, p: { stripe: P('Stripe', 100, 100, { man: 1, s: DOC.stripe }) } },
    push: { n: 'Push service', g: 'out', ic: 'bell', m: 'end', soft: 1, d: 'Brings a message to phones.', l: 100, p: { fcm: P('Firebase Cloud Messaging', 1e4, 1e4, { man: 1, s: DOC.fcm }) } },
    mail: { n: 'E-mail and SMS', g: 'out', ic: 'mail', m: 'end', soft: 1, d: 'Another company that delivers mails or text messages.', l: 200, p: { mail: P('E-mail service', 500, 500, { man: 1, per: 100 }), sms: P('SMS service', 100, 100, { man: 1, per: 8000 }) } },
    ext: { n: 'Other service', g: 'out', ic: 'globe', m: 'end', d: 'Any service that you do not run yourself.', l: 200, p: { ext: P('Outside API', 1000, 1000, { man: 1 }) } },

    coord: { n: 'Coordinator', g: 'ops', ic: 'crown', m: 'end', d: 'A small group of machines that always agree: who leads, who holds the lock, which servers are alive.', l: 5, o: { cpu: 8, ram: 16 }, p: { etcd: P('etcd', 10000, 5000, { gb: 2, k: 3, s: DOC.etcd }), zk: P('ZooKeeper', 10000, 3000, { gb: 2, k: 3 }) } },
    ids: { n: 'ID service', g: 'ops', ic: 'tag', m: 'end', d: 'Gives every new thing its own number.', l: 1, o: { cpu: 2, ram: 2, x: 1 }, p: { snow: P('Snowflake style', 50000, 50000, { gb: .5 }), tick: P('Blocks of 1,000 numbers', 5e6, 5e6, { gb: .5 }) } },
    watch: { n: 'Monitoring', g: 'ops', ic: 'chart', m: 'store', soft: 1, d: 'Collects numbers and logs, and wakes you up. If it fails, your users do not notice.', l: 2, o: { cpu: 4, ram: 16 }, p: { prom: P('Prometheus and Grafana', 50000, 50000, { gb: 4 }) } }
  };
  for (const [k, t] of Object.entries(TYPES)) { t.k = k; t.o ||= {}; t.p ||= { std: P(t.n, 0, 0) }; t.p0 = Object.keys(t.p)[0]; }
  const CPU = [1, 2, 4, 8, 16, 32, 64], RAM = [1, 2, 4, 8, 16, 32, 64, 128, 256], WORK = { light: ['Light: read a little, answer', 1], normal: ['Normal: several checks and steps', .4], heavy: ['Heavy: build a page or a file', .05] };
  /* the settings that a box may have. Everything from a saved file goes through here */
  const RANGE = { rps: [0, 5e6], read: [0, 100], hit: [0, 99], block: [0, 100], max: [1, 5e6], x: [1, 100], auto: [0, 100], pool: [1, 100], retry: [0, 5] };
  const PICK = { cpu: CPU, ram: RAM, work: Object.keys(WORK), algo: ['rr', 'least'], shape: ['flat', 'spike', 'wave', 'grow'], off: [0, 1] };
  const prod = n => TYPES[n.t].p[n.o.p] || TYPES[n.t].p[TYPES[n.t].p0];
  const has = (n, k) => { const t = TYPES[n.t], p = prod(n); return k === 'cpu' || k === 'ram' ? !p.man && k in t.o : k === 'x' ? k in t.o || !!p.u : k === 'auto' ? !!t.scale : k === 'shape' || k === 'retry' ? t.m === 'src' && n.t !== 'bots' : k in t.o; };
  function clean(d) {
    const n = [], ids = new Set, e = [], num = v => Number.isFinite(+v) ? +v : 0;
    for (const x of (Array.isArray(d?.n) ? d.n : []).slice(0, 80)) {
      if (!x || !Object.hasOwn(TYPES, x.t) || typeof x.id !== 'string' || !/^\w{1,12}$/.test(x.id) || ids.has(x.id)) continue; const t = TYPES[x.t], o = { ...t.o }, v = x.o && typeof x.o === 'object' ? x.o : {}; ids.add(x.id);
      o.p = typeof v.p === 'string' && Object.hasOwn(t.p, v.p) ? v.p : t.p0; for (const k in RANGE) if (v[k] != null) o[k] = Math.max(RANGE[k][0], Math.min(RANGE[k][1], num(v[k]))); for (const k in PICK) if (PICK[k].includes(v[k])) o[k] = v[k];
      n.push({ id: x.id, l: String(x.l ?? t.n).slice(0, 40), t: x.t, x: Math.max(-5000, Math.min(9000, Math.round(num(x.x)))), y: Math.max(-5000, Math.min(9000, Math.round(num(x.y)))), o });
    }
    const out = { n, e }; for (const x of (Array.isArray(d?.e) ? d.e : []).slice(0, 240)) if (x && !why(out, x.a, x.b)) e.push({ a: x.a, b: x.b, s: Math.max(0, Math.min(1e6, Number.isFinite(+x.s) ? +x.s : 100)), k: ['r', 'w', 'a'].includes(x.k) ? x.k : '' });
    return out;
  }
  /* the short notation of js/labs.js: "id:Name:type:column,row:option=value,..." and "a>b a>c:r50" (r reads, w writes, a everything, 50 percent) */
  const GX = 180, GY = 170;
  function parse(nodes, wires) {
    const n = nodes.split(';').map(s => { const [id, l, t, xy, opt] = s.trim().split(':'), [x, y] = xy.split(',').map(Number), o = {}; (opt || '').split(',').filter(Boolean).forEach(q => { const [k, v] = q.split('='); o[k] = isNaN(v) ? v : +v; }); return { id, l, t, x: x * GX, y: y * GY, o }; });
    const e = wires.split(' ').filter(Boolean).map(wire); return clean({ n, e });
  }
  const wire = s => { const [ab, q = ''] = s.split(':'), [a, b] = ab.split('>'), m = /^([rwa]?)(\d*)$/.exec(q); return { a, b, k: m[1], s: m[2] ? +m[2] : 100 }; };
  /* "u.rps=20000 c.off=1 -a>b +a>b:r" changes a design. Used by the experiments */
  function patch(d, txt) {
    d = structuredClone(d); for (const q of txt.split(' ').filter(Boolean)) {
      if (q[0] === '-') { const { a, b } = wire(q.slice(1)); d.e = d.e.filter(e => !(e.a === a && e.b === b)); } else if (q[0] === '+') d.e.push(wire(q.slice(1))); else if (q.includes('>')) d.e.push(wire(q));
      else { const [, id, k, v] = /^(\w+)\.(\w+)=(.*)$/.exec(q); d.n.find(n => n.id === id).o[k] = isNaN(v) ? v : +v; }
    } return clean(d);
  }
  /* why two boxes cannot be connected, or nothing if they can */
  function why(d, a, b) {
    const A = d.n.find(n => n.id === a), B = d.n.find(n => n.id === b); if (!A || !B) return 'This box does not exist.'; if (a === b) return 'A box cannot be connected to itself.'; if (TYPES[B.t].m === 'src') return `Nothing flows into “${B.l}”. Requests start there.`;
    if (TYPES[A.t].m === 'end') return `“${A.l}” is an end point. Draw the line towards it.`; if (d.e.some(e => e.a === a && e.b === b)) return 'These two are connected already.';
    const seen = new Set, go = x => x === a || !seen.has(x) && (seen.add(x), d.e.some(e => e.a === x && go(e.b))); if (go(b)) return 'That would send requests in a circle.'; return '';
  }

  /* ---------- limits and prices ---------- */
  /* what one copy of a box can do per second, and what holds it back */
  function capOf(n) {
    const t = TYPES[n.t], p = prod(n); if (t.m === 'src') return { r: Infinity, w: Infinity, by: '' }; if (p.man) return { r: p.r, w: p.w, by: 'service' }; if (!('cpu' in t.o)) return { r: p.r, w: p.w, by: 'unit' };
    const { cpu, ram } = n.o, mem = p.gb ? ram / p.gb : Infinity, c = p.one ? 1 : Math.min(cpu, mem), f = c * (WORK[n.o.work]?.[1] ?? 1); return { r: p.r * f, w: p.w * f, by: p.one ? 'one' : mem < cpu ? 'memory' : 'cpu' };
  }
  const copies = n => has(n, 'x') ? n.o.x || 1 : 1;
  const price = (n, x, rate) => { const p = prod(n), t = TYPES[n.t]; if (t.m === 'src' || p.free) return 0; const unit = p.man || !('cpu' in t.o) ? p.c || 0 : (n.o.cpu * 22 + n.o.ram * 3.5) * (p.k || 1); return unit * x + (p.per || 0) * rate * 2.63; /* 2.63 million seconds in a month */ };

  /* ---------- the simulation ---------- */
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0), short = v => v >= 1e6 ? +(v / 1e6).toFixed(v < 1e7 ? 1 : 0) + 'M' : v >= 1e4 ? Math.round(v / 1e3) + 'K' : v >= 1e3 ? +(v / 1e3).toFixed(1) + 'K' : v >= 10 || v === 0 ? String(Math.round(v)) : String(+v.toFixed(1));
  const ITEM = { queue: 'jobs', stream: 'events' }, CRASH = 3, BACK = 10;
  function Sim(design) {
    let d, N, order; const S = new Map, E = new Map; const sim = { t: 0, log: [], S, E, now: null, sent: 0, good: 0 };
    const say = (kind, id, text) => { sim.log.push({ t: sim.t, kind, id, text }); if (sim.log.length > 60) sim.log.shift(); };
    const fresh = n => ({ k: copies(n), down: [], join: [], heat: 0, u: 0, a: 1, a0: 1, r: 0, w: 0, b: 0, lat: 0, sr: 1, sw: 1, lr: 0, lw: 0, q: {}, out: 0, bad: 0, dead: 0, busy: 0, idle: 0, crashes: 0, peak: 0, conn: 0, room: 0, lead: 0, open: 0, wait: 0, up: copies(n), fail: 0 });
    /* the design may change while the traffic runs. Boxes that stay keep their state */
    sim.set = nd => {
      d = nd; N = Object.fromEntries(d.n.map(n => [n.id, n])); for (const id of [...S.keys()]) if (!N[id]) S.delete(id);
      for (const n of d.n) { let s = S.get(n.id); if (!s) S.set(n.id, s = fresh(n)); const want = copies(n), max = has(n, 'auto') && n.o.auto > want ? n.o.auto : want; if (want !== s.base) { if (s.base != null) { s.down = []; s.join = []; s.k = want; s.heat = 0; } s.base = want; } if (s.k + s.down.length + s.join.length > max) { s.k = want; s.down = []; s.join = []; } if (n.o.off && !s.off) { s.k = 0; s.down = []; s.join = []; say('bad', n.id, `${n.l} is down. You switched it off.`); } if (!n.o.off && s.off) { s.k = want; s.heat = 0; say('ok', n.id, `${n.l} works again.`); } s.off = !!n.o.off; }
      const seen = new Set; order = []; const go = id => { if (seen.has(id)) return; seen.add(id); d.e.forEach(e => e.a === id && go(e.b)); order.unshift(id); }; d.n.forEach(n => go(n.id)); E.clear(); d.e.forEach(e => E.set(e, { r: 0, w: 0, b: 0, ok: 1 }));
    };
    const outs = id => d.e.filter(e => e.a === id), alive = id => S.get(id).k > 0;
    const shape = n => { const t = sim.t; return n.o.shape === 'spike' ? (t % 40 >= 10 && t % 40 < 20 ? 10 : 1) : n.o.shape === 'wave' ? 1 + .8 * Math.sin(t / 60 * 2 * Math.PI) : n.o.shape === 'grow' ? 1 + t / 20 : 1; };
    sim.rate = n => n.o.rps * shape(n);
    function flow(dt) {
      for (const f of E.values()) f.r = f.w = f.b = 0; for (const s of S.values()) { s.r = s.w = s.b = 0; s.conn = 0; }
      for (const id of order) {
        const n = N[id], s = S.get(id), t = TYPES[n.t], c = capOf(n), L = outs(id); let { r, w, b } = s;
        if (t.m === 'src') { let more = 1; for (let i = 1; i <= (n.o.retry || 0); i++) more += s.fail ** i; const all = n.o.off ? 0 : sim.rate(n) * more; if (n.t === 'bots') b = all; else { r = all * n.o.read / 100; w = all - r; } s.r = r; s.w = w; s.b = b; s.u = 0; s.a = 1; }
        else {
          const all = r + w + b; s.u = s.k ? (r + b) / (c.r * s.k) + w / (c.w * s.k) : all ? 99 : 0; s.a = s.k ? Math.min(1, 1 / Math.max(s.u, 1e-9)) : 0;
          if (t.conn && s.k) { s.lines = 100 * Math.max(1, (n.o.ram || 8) / 4) * s.k; s.full = !prod(n).man && s.conn > s.lines; if (s.full) s.a = Math.min(s.a, s.lines / s.conn); }
        }
        s.peak = Math.max(s.peak, s.k ? s.u : 0); r *= s.a; w *= s.a; b *= s.a;
        const put = (e, x, y, z) => { const f = E.get(e), q = S.get(e.b); f.r += x; f.w += y; f.b += z; q.r += x; q.w += y; q.b += z; }, m = e => e.s / 100, T2 = e => TYPES[N[e.b].t];
        if (n.t === 'shield') b *= 1 - n.o.block / 100;
        if (n.t === 'limit') { b *= .1; /* one attacker sends far more than one person, so a limit per caller hits them first */ s.lim = Math.min(1, n.o.max / Math.max(1e-9, r + w + b)); r *= s.lim; w *= s.lim; b *= s.lim; }
        if (n.t === 'breaker') { s.open = Math.max(0, s.open - dt); if (!s.open && L.length && (r + w + b) && Math.min(...L.map(e => S.get(e.b).sr)) < .5) { s.open = 6; say('warn', id, `${n.l} opened. The broken part is not asked for six seconds.`); } if (s.open) { r = w = b = 0; } }
        if (t.m === 'src' || t.m === 'split') {
          const base = t.m === 'src' ? L : n.t === 'dns' ? L.filter(e => S.get(e.b).bad < 5) : t.re ? L.filter(e => S.get(e.b).dead < t.re) : L, use = base.length ? base : L; s.w8 = new Map;
          const wt = e => { const q = S.get(e.b); return m(e) * (t.re ? (n.o.algo === 'least' ? capOf(N[e.b]).r : 1) * Math.max(1, q.k) : 1); };
          for (const k of ['r', 'w']) { const g = use.filter(e => !e.k || e.k === 'a' || e.k === k), tot = sum(g, wt); g.forEach(e => { const p = tot ? wt(e) / tot : 0; const z = s.w8.get(e) || { r: 0, w: 0 }; z[k] = p; s.w8.set(e, z); put(e, k === 'r' ? r * p : 0, k === 'w' ? w * p : 0, k === 'r' ? b * p : 0); }); }
        } else if (t.m === 'pass') { L.forEach(e => put(e, e.k === 'w' ? 0 : r * m(e), e.k === 'r' ? 0 : w * m(e), e.k === 'w' ? 0 : b * m(e))); }
        else if (t.m === 'mem') { const miss = 1 - n.o.hit / 100; L.forEach(e => { const st = T2(e).rep; put(e, e.k === 'w' ? 0 : r * miss * m(e), e.k === 'r' || st ? 0 : w * m(e), e.k === 'w' ? 0 : b * miss * m(e)); }); }
        else if (t.m === 'call') {
          /* a cache next to a database: reads try the cache first, and only the misses reach the database */
          const mem = L.filter(e => N[e.b].t === 'cache' && e.k !== 'w'), miss = mem.reduce((p, e) => p * (1 - (N[e.b].o.hit / 100) * S.get(e.b).a0 * Math.min(1, m(e))), 1), thru = x => mem.some(e => alive(e.b) && d.e.some(q => q.a === e.b && q.b === x)), reps = L.filter(e => T2(e).rep && alive(e.b));
          /* a job has no reader who waits for it. It counts as writing, but it may read on a line for reads, and it fills an index */
          const ups = d.e.filter(v => v.b === id).map(v => N[v.a].t), job = ups.length > 0 && ups.every(v => TYPES[v].m === 'queue' || v === 'timer' || v === 'things');
          s.pr = new Map; for (const e of L) {
            const q = T2(e), to = S.get(e.b), db = q.m === 'store' && q.g === 'data' && !q.ro && N[e.b].t !== 'blob'; let x = 1, y = 1; const main = db && !q.rep && reps.some(z => d.e.some(v => v.a === e.b && v.b === z.b));
            if (e.k === 'w') x = 0; else if (e.k === 'a' || e.k === 'r' && !db); /* everything, whatever the cache knows */ else if (q.rep) { x = miss; const lead = d.e.find(v => v.b === e.b && !TYPES[N[v.a].t].rep && TYPES[N[v.a].t].conn), L0 = lead && S.get(lead.a); y = L0 && L0.dead > 6 && L.some(v => v.b === lead.a) && L.find(v => reps.includes(v) && d.e.some(z => z.a === lead.a && z.b === v.b)) === e ? 1 : 0; if (y && !to.lead) say('ok', e.b, `${N[e.b].l} took over as the main database.`); to.lead = y; if (y) L0.gone = 1; x /= Math.max(1, reps.length); if (!alive(e.b) && (reps.length || lead && L.some(v => v.b === lead.a))) x = 0; }
            else if (db) { x = thru(e.b) ? 0 : main ? 0 : miss; if (to.dead > 6 && reps.some(z => S.get(z.b).lead)) { x = y = 0; } } else if (q.ro) y = job ? 1 : 0; else if (q.m === 'queue') x = 0;
            if (e.k === 'r') y = 0; x *= m(e); y *= m(e); const j = job && e.k === 'r' ? x : 0; s.pr.set(e, { r: Math.min(1, x), w: Math.min(1, y), j: Math.min(1, j), nr: x, nw: y, nj: j }); put(e, r * x + w * j, w * y, b * x);
            if (q.conn) to.conn += n.t === 'fn' ? (r + w) * .1 : (n.o.pool || 10) * s.k;
          }
        } else if (t.m === 'store') L.forEach(e => put(e, 0, (e.k === 'r' ? 0 : w) * m(e), 0));
        else if (t.m === 'queue') {
          /* the readers take as much as they can. The rest waits */
          const inn = r + w + b, keep = (prod(n).keep || Infinity) * Math.max(1, (n.o.ram || 1)); const side = L.filter(e => e.s < 100), way = L.filter(e => e.s >= 100), room = e => { const z = S.get(e.b), c2 = capOf(N[e.b]); return z.sw < .05 && d.e.some(q => q.a === e.b) ? 0 : z.k * c2.w * .97; /* a reader that cannot finish its work leaves the jobs in the queue */ };
          s.out = 0; const send = (key, es) => { const rm = sum(es, room), have = (s.q[key] || 0) / dt + inn, o = Math.min(have, rm); s.q[key] = Math.max(0, (have - o) * dt); if (s.q[key] < 1e-6) s.q[key] = 0; es.forEach(e => put(e, 0, rm ? o * room(e) / rm : 0, 0)); s.out += o; };
          const keys = new Set; if (t.each === 'one' || !way.length) { send('*', way); keys.add('*'); } else way.forEach(e => { send(e.b, [e]); keys.add(e.b); }); for (const k in s.q) if (!keys.has(k)) delete s.q[k]; side.forEach(e => put(e, 0, s.out * m(e), 0));
          const was = s.wait; s.wait = Math.max(0, ...Object.values(s.q)); s.grow = s.wait > was + .5; s.delay = s.wait ? s.wait / Math.max(1e-9, t.each === 'one' ? s.out : s.out / Math.max(1, way.length)) : 0;
          if (s.wait > keep) { for (const k in s.q) s.q[k] = Math.min(s.q[k], keep); s.a = Math.min(s.a, s.out / Math.max(inn, 1e-9)); if (!s.fullq) say('bad', id, `${n.l} is full and refuses new messages.`); s.fullq = 1; } else if (s.wait < keep * .9) s.fullq = 0;
        }
        if (n.t === 'pool') L.forEach(e => { if (T2(e).conn) S.get(e.b).conn += 20; }); if (s.full && !s.fulls) say('bad', id, `${n.l}: too many open connections, ${short(s.conn)} wanted and ${short(s.lines)} allowed. A connection pooler helps.`); s.fulls = !!s.full;
      }
    }
    /* back from the last box to the first: what share of the requests gets an answer, and after how many ms */
    function answers() {
      for (const id of [...order].reverse()) {
        const n = N[id], s = S.get(id), t = TYPES[n.t], p = prod(n), L = outs(id), base = p.l ?? t.l ?? 0, u = s.u, own = s.k ? u < 1 ? base * (1 + Math.min(12, .3 * u * u / Math.max(.025, 1 - u))) : base * 13 + Math.min(3000, (u - 1) * 1500) : 0; s.lat = own; s.a0 = s.a; const G = e => S.get(e.b); let R = 1, W = 1, lr = 0, lw = 0;
        if (t.m === 'src' || t.m === 'split') { R = W = 0; s.w8?.forEach((z, e) => { const g = S.get(e.b); if (!g) return; R += z.r * g.sr; W += z.w * g.sw; lr += z.r * g.lr; lw += z.w * g.lw; }); }
        else if (t.m === 'pass') { L.forEach(e => { if (e.k !== 'w') { R *= G(e).sr; lr += G(e).lr; } if (e.k !== 'r') { W *= G(e).sw; lw += G(e).lw; } }); if (!L.length) R = W = 0; if (n.t === 'breaker' && s.open) { R = W = 1; lr = lw = 0; } if (n.t === 'limit') { R *= s.lim ?? 1; W *= s.lim ?? 1; } }
        else if (t.m === 'mem') { const miss = 1 - n.o.hit / 100; L.forEach(e => { const f = Math.min(1, e.s / 100) * miss; if (e.k !== 'w') { R *= 1 - f * (1 - G(e).sr); lr += f * G(e).lr; } if (e.k !== 'r' && !TYPES[N[e.b].t].rep) { W *= 1 - Math.min(1, e.s / 100) * (1 - G(e).sw); lw += G(e).lw; } }); if (n.t === 'cdn' && !L.length) { R = 1 - miss; W = 0; } }
        else if (t.m === 'call') s.pr?.forEach((z, e) => { const g = S.get(e.b), q = TYPES[N[e.b]?.t]; if (!g || !q) return; const soft = q.soft && !(N[e.b].t === 'cache' && outs(e.b).length); if (!soft) { R *= 1 - z.r * (1 - g.sr); W *= (1 - z.w * (1 - g.sw)) * (1 - z.j * (1 - g.sr)); } if (g.k) { lr += Math.min(z.nr, 10) * (soft && N[e.b].t !== 'cache' ? 0 : g.lr); lw += Math.min(z.nw, 10) * (soft ? 0 : g.lw) + Math.min(z.nj, 10) * (soft && N[e.b].t !== 'cache' ? 0 : g.lr); } });
        s.sr = s.a * R; s.sw = s.a * W; s.lr = own + lr; s.lw = own + lw; s.bad = Math.min(s.sr, s.sw) < .5 && L.length ? s.bad + sim.dt : s.k ? 0 : s.bad + sim.dt;
      }
      for (const [e, f] of E) f.ok = S.get(e.b).a;
    }
    /* heat, crashes, restarts, new copies */
    function health(dt) {
      for (const id of order) {
        const n = N[id], s = S.get(id), t = TYPES[n.t], p = prod(n); if (t.m === 'src') continue; if (s.k) { s.dead = 0; } else s.dead += dt; if (s.k && s.lead && t.rep) { const l = d.e.find(v => v.b === id && TYPES[N[v.a].t].conn); if (l && alive(l.a)) s.lead = 0; }
        if (s.off) continue; s.join = s.join.filter(x => x > sim.t || (s.k++, 0)); const n0 = s.down.length; s.down = s.down.filter(x => x > sim.t || (s.k++, 0)); if (s.down.length < n0) say('ok', id, `${n.l} started again.`);
        if (!p.man && s.k) {
          s.heat = s.u > 1.2 ? s.heat + Math.min(2, s.u - 1) * dt : Math.max(0, s.heat - dt);
          if (s.heat >= CRASH) { s.heat = CRASH / 2; s.k--; s.crashes++; s.down.push(sim.t + BACK); say('bad', id, copies(n) > 1 || s.k ? `One copy of ${n.l} crashed at ${Math.round(s.u * 100)}% load. ${s.k ? s.k + ' left, and they must carry more.' : 'None is left.'}` : `${n.l} crashed at ${Math.round(s.u * 100)}% load.`); if (!s.k) s.heat = 0; }
        }
        const top = has(n, 'auto') ? n.o.auto || 0 : 0; if (top > copies(n)) {
          s.busy = s.u > .7 ? s.busy + dt : 0; s.idle = s.u < .3 ? s.idle + dt : 0; const have = s.k + s.down.length + s.join.length;
          if (s.busy >= 3 && have < top) { const add = Math.min(top - have, Math.max(1, Math.ceil(s.k * Math.min(1, s.u / .7 - 1)))); for (let i = 0; i < add; i++) s.join.push(sim.t + 4); s.busy = 0; say('up', id, `${n.l} grows: ${add} more ${add > 1 ? 'copies are' : 'copy is'} starting.`); } else if (s.idle > 12 && s.k > copies(n)) { s.k--; s.idle = 8; say('up', id, `${n.l} shrinks to ${s.k}.`); }
        }
      }
    }
    sim.dt = .25; sim.step = (dt = .25) => {
      sim.dt = dt; flow(dt); answers(); health(dt); sim.t += dt; let all = 0, ok = 0, lat = 0, cost = 0;
      for (const n of d.n) { const s = S.get(n.id); cost += price(n, Math.max(copies(n), s.k + s.down.length), s.r + s.w + s.b); if (TYPES[n.t].m !== 'src') continue; if (n.t === 'bots') { s.fail = 0; continue; } const v = s.r + s.w, g = s.r * s.sr + s.w * s.sw; s.fail = v ? 1 - g / v : 0; const want = n.o.off ? 0 : sim.rate(n); all += want; ok += want * (1 - s.fail ** ((n.o.retry || 0) + 1)); lat += (s.r * s.lr + s.w * s.lw) / Math.max(v, 1e-9) * want; }
      sim.sent += all * dt; sim.good += ok * dt; return sim.now = { all, ok: all ? ok / all : 1, lat: all ? lat / all : 0, cost };
    };
    sim.set(design); sim.node = id => N[id]; sim.design = () => d; return sim;
  }
  /* the box that is in the most trouble */
  function worst(sim) {
    let best = null; for (const n of sim.design().n) { const s = sim.S.get(n.id), m = TYPES[n.t].m; if (m === 'src') continue; const v = s.off ? 1e6 : !s.k ? 1e5 : s.full ? 1e4 : s.u > 1 ? 100 * s.u : s.grow && s.delay > 5 ? 99 : s.u; if (!best || v > best.v) best = { n, s, v, why: s.off ? 'off' : !s.k ? 'down' : s.full ? 'conn' : s.u > 1 ? 'over' : s.grow && s.delay > 5 ? 'queue' : s.u > .7 ? 'near' : 'fine' }; } return best;
  }
  /* how much traffic the design can carry: steady traffic, more and more of it, until something gives */
  function trial(design, f, secs = 60) {
    const d = structuredClone(design); d.n.forEach(n => { if (TYPES[n.t].m === 'src' && n.t !== 'bots') { n.o.rps *= f; delete n.o.shape; n.o.retry = 0; } }); const sim = Sim(d); let bad = null, w = null; for (let t = 0; t < secs; t += .5) { const r = sim.step(.5); if (t >= secs * .6 && !bad) { const x = worst(sim); if (r.ok < .99 || x && (x.why === 'queue' || x.why === 'over' || x.why === 'down')) { bad = 1; w = x; } } } return { ok: !bad, w: w || worst(sim) };
  }
  function limit(design) {
    const base = sum(design.n.filter(n => TYPES[n.t].m === 'src' && n.t !== 'bots' && !n.o.off), n => n.o.rps); if (!base) return null; let lo = 0, hi = 1, w = null, r = null; while (hi < 1e7 / base && (r = trial(design, hi)).ok) { lo = hi; hi *= 2; } w = r?.w; if (r?.ok) return { rps: base * lo, w: null };
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; r = trial(design, m); if (r.ok) lo = m; else { hi = m; w = r.w; } } return { rps: base * lo, w };
  }
  /* a challenge: the traffic and the kind of work are fixed, and every point must hold for the last half of a minute */
  function judge(design, g) {
    const d = structuredClone(design), us = d.n.filter(n => n.t === 'users' && !n.o.off), tot = sum(us, n => n.o.rps) || 1; us.forEach(n => { n.o.rps = tot ? n.o.rps / tot * g.rps : g.rps; n.o.read = g.read ?? 90; n.o.shape = g.shape || 'flat'; n.o.retry = 0; });
    if (g.bots) { const bs = d.n.filter(n => n.t === 'bots'); if (!bs.length) return [['The attackers are still in the picture', false, 'You removed them']]; bs.forEach(n => { n.o.rps = g.bots / bs.length; n.o.off = 0; }); }
    d.n.forEach(n => { if (n.o.hit != null) n.o.hit = Math.min(n.o.hit, 90); if (n.t === 'server') n.o.work = g.work || 'light'; if (n.t === 'worker' && g.job) n.o.p = g.job; });
    const reach = new Set, go = id => { if (!reach.has(id)) { reach.add(id); d.e.forEach(e => e.a === id && e.s > 0 && go(e.b)); } }; us.forEach(n => go(n.id)); const types = new Set(d.n.filter(n => reach.has(n.id)).map(n => n.t));
    const run = (x, half) => { const sim = Sim(x); let ok = 1, lat = 0, cost = 0, delay = 0, n = 0; const all = { s: 0, g: 0 }; for (let t = 0; t < 80; t += .25) { const r = sim.step(.25); if (t < half) continue; n++; all.s += r.all; all.g += r.all * r.ok; lat += r.lat; cost += r.cost; x.n.forEach(q => { const s = sim.S.get(q.id); if (reach.has(q.id) && s.wait) delay = Math.max(delay, s.delay); }); } ok = all.s ? all.g / all.s : 0; return { ok, lat: lat / n, cost: cost / n, delay }; };
    const m = run(d, g.shape ? 0 : 30), pc = v => (Math.floor(v * 1000) / 10) + '%', out = [[`${short(g.rps)} requests per second, ${g.ok || 99}% answered`, us.length > 0 && m.ok * 100 >= (g.ok || 99), us.length ? pc(m.ok) + ' answered' : 'There are no users']];
    (g.need || []).forEach(([ts, txt]) => out.push([txt, ts.split('|').some(t => types.has(t)), ts.split('|').some(t => types.has(t)) ? 'Yes' : 'Not connected'])); if (g.lat) out.push([`Answers in under ${g.lat} ms`, m.ok > .5 && m.lat <= g.lat, Math.round(m.lat) + ' ms']); if (g.delay) out.push([`No job waits longer than ${g.delay} seconds`, m.delay <= g.delay, m.delay > 3600 ? 'More than an hour' : Math.round(m.delay) + ' seconds']);
    if (g.cost) out.push([`Costs at most $${g.cost.toLocaleString('en-US')} a month`, m.cost <= g.cost, '$' + Math.round(m.cost).toLocaleString('en-US')]);
    (g.lose || []).forEach(([t, txt]) => { const xs = d.n.filter(n => n.t === t && reach.has(n.id)); let good = xs.length > 0, who = xs.length ? 'Yes' : 'There is none'; for (const x of xs) { const z = structuredClone(d), q = z.n.find(n => n.id === x.id); if (copies(q) > 1) { q.o.x = copies(q) - 1; q.o.auto = 0; } else q.o.off = 1; if (run(z, 30).ok < .99) { good = false; who = `Not without ${x.l}`; break; } } out.push([txt, good, who]); });
    return out;
  }
  return { TYPES, GROUPS, CPU, RAM, WORK, RANGE, prod, has, clean, parse, patch, why, capOf, copies, price, Sim, worst, limit, judge, short, GX, GY };
})();
if (typeof module !== 'undefined') module.exports = LABKIT;
