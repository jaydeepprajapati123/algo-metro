'use strict';
/* ---------- the ready-made design of every system design topic, for the traffic lab ----------
   [boxes, lines, experiments]. The notation is explained in labkit.js at parse() and patch().
   An experiment is [button, change, what must happen, explanation]. "What must happen" is checked by tools/labtest.js:
   ok = at least 99% answered, bad = less, x! = box x crashes, x> = box x gets more than it can do, x+ = the line in front of box x gets longer and longer, x< = box x stays below 70%. */
const LABS = {
  /* ---- core ideas ---- */
  'system-design-intro': ['u:Users:users:0,1:rps=8000;lb:Load balancer:lb:1,1;s1:Server 1:server:2,0;s2:Server 2:server:2,2;c:Cache:cache:3,0;d:Database:sql:3,2', 'u>lb lb>s1 lb>s2 s1>c s2>c s1>d s2>d', [
    ['Break server 1', 's1.off=1', 'ok', 'After two seconds the load balancer notices it, and server 2 takes all the traffic. That is why there are two.'],
    ['Switch off the cache', 'c.off=1', 'd>', 'Now every read goes to the database. It gets more than it can answer, although no user came in addition.'],
    ['Send 40,000 requests per second', 'u.rps=40000', 's1!', 'Two servers can do 20,000 together. Both crash, one after the other.']]],
  'requirements-breakdown': ['u:Users:users:0,1:rps=2000;s:Server:server:1,1;c:Cache:cache:2,0;d:Database:sql:2,1;b:Photos:blob:2,2', 'u>s s>c s>d s>b:20', [
    ['What if everybody writes?', 'u.read=10', 'ok', 'Same number of requests, but 1,800 of them write now. The database is close to its limit. Ask early: more reading or more writing?'],
    ['Ten times the users', 'u.rps=20000', 's!', 'The question “how many users?” decides the design. One server is not enough for this number.'],
    ['Ten times the users, with four servers', 'u.rps=20000 s.x=4 d.cpu=8 d.ram=32', 'ok', 'More copies of the server and a larger database. Nothing else had to change.']]],
  'four-growth-problems': ['u:Users:users:0,1:rps=9000;lb:Load balancer:lb:1,1;s:Servers:server:2,1:x=2;c:Cache:cache:3,0;d:Main database:sql:3,1;r:Read copy:copy:4,0;q:Queue:queue:3,2;w:Workers:worker:4,2', 'u>lb lb>s s>c s>d s>r d>r s>q q>w', [
    ['Too many people', 'u.rps=30000', 's!', 'The servers are the first to break. Add copies: a load balancer is there already.'],
    ['Too much data to write', 'u.read=40', 'd>', 'A read copy does not help with writes, because each write must reach every copy. Now you need sharding.'],
    ['Too slow: heavy work in the server', 's.work=heavy', 's!', 'Each request now takes twenty times more work. Move such work to the workers behind the queue.']]],
  'standard-blueprint': ['u:Users:users:0,1:rps=15000;lb:Load balancer:lb:1,1;s:Servers:server:2,1:x=3;c:Cache:cache:3,0;d:Database:sql:3,1;r:Read copy:copy:4,0;q:Queue:queue:3,2;w:Workers:worker:4,2', 'u>lb lb>s s>c s>d:15 s>r d>r s>q q>w w>d', [
    ['Lose the read copy', 'r.off=1', 'ok', 'The main database answers the reads as well. The cache keeps most of them away, so it holds.'],
    ['Lose the read copy and the cache', 'r.off=1 c.off=1', 'd>', 'Now all reads meet the main database at once, and it cannot carry them.'],
    ['Stop the workers', 'w.off=1', 'q+', 'Users notice nothing: the queue keeps the jobs. But the line grows until the workers are back.']]],
  'client-server-http': ['u:Browser:users:0,1:rps=3000;n:DNS:dns:1,1;s:Web server:server:2,1;d:Database:sql:3,1', 'u>n n>s s>d', [
    ['Send 30,000 requests per second', 'u.rps=30000', 's!', 'The server is a normal computer. When it gets three times its limit, it stops answering anybody.'],
    ['Use a slower language', 's.p=py', 's!', 'The same machine with Python can do about 1,200 simple requests per second, not 10,000. You need more copies, not another design.'],
    ['Python with four copies', 's.p=py s.x=4', 'ok', 'Four copies carry the same traffic. HTTP keeps no memory between requests, so any copy can answer.']]],
  'tcp-udp': ['p:Players:users:0,0:rps=20000,read=50;w:Web pages:users:0,2:rps=3000;g:Game server (UDP):media:1,0;s:Web server (TCP):server:1,2;d:Database:sql:2,2', 'p>g w>s s>d', [
    ['A big match: 150,000 packets per second', 'p.rps=150000', 'g!', 'Even small packets cost work. With UDP the extra ones are simply lost, and nobody asks for them again.'],
    ['Web users press reload', 'w.rps=14000 w.retry=3', 's!', 'Lost web requests are sent again, so the server gets even more than before. That is how a small overload grows.'],
    ['Twice the CPU for the game', 'p.rps=150000 g.cpu=8', 'ok', 'Packets need CPU and little memory. Eight CPUs carry this match.']]],
  'dns': ['u:Users:users:0,1:rps=6000;n:DNS:dns:1,1;a:Servers in Mumbai:server:2,0;b:Servers in London:server:2,2;d:Database:sql:3,1', 'u>n n>a n>b a>d b>d', [
    ['Mumbai goes down', 'a.off=1', 'ok', 'For some seconds half of the users see errors, because DNS answers are remembered for a while. Then all go to London.'],
    ['DNS goes down', 'n.off=1', 'bad', 'All servers are healthy, and still nobody finds them.'],
    ['Four times the users', 'u.rps=24000', 'a!', 'DNS itself is hardly working. The servers behind it are the limit.']]],
  'https-tls': ['u:Browsers:users:0,1:rps=8000;lb:TLS ends here:lb:1,1;s:Servers:server:2,1:x=2;d:Database:sql:3,1:cpu=4,ram=16', 'u>lb lb>s s>d', [
    ['Give the front box one CPU and more users', 'u.rps=60000 lb.cpu=1', 'lb!', 'Encryption is CPU work. Behind this box the traffic is plain, so the servers are free from it.'],
    ['Lose one copy of the server', 's.x=1', 'ok', 'One copy can do 10,000. That is just enough, with little room left.'],
    ['Lose the front box', 'lb.off=1', 'bad', 'There is only one, so everything is offline. Real systems run two of them.']]],
  'scaling': ['u:Users:users:0,1:rps=9000;lb:Load balancer:lb:1,1;s:Servers:server:2,1;c:Cache:cache:3,0;d:Database:sql:3,2:cpu=4,ram=16', 'u>lb lb>s s>c s>d', [
    ['Twice the users', 'u.rps=18000', 's!', 'One server with 2 CPUs and 2 GB can do about 10,000 simple requests per second. At 18,000 it crashes.'],
    ['Vertical: a larger machine', 'u.rps=18000 s.cpu=8 s.ram=8', 'ok', 'Four times the machine, about four times the requests. But there is a largest machine, and it is still only one.'],
    ['Horizontal: three small machines', 'u.rps=18000 s.x=3', 'ok', 'Three copies do 30,000. When one crashes, two are left.'],
    ['Let it grow alone', 'u.rps=9000 u.shape=grow s.auto=8 d.cpu=16 d.ram=64', 'ok', 'The traffic rises and new copies start in time. Watch the number at the corner of the servers.']]],
  'latency-availability': ['u:Users:users:0,1:rps=5000;lb:Load balancer:lb:1,1;s1:Server 1:server:2,0;s2:Server 2:server:2,2;d:Database:sql:3,1', 'u>lb lb>s1 lb>s2 s1>d s2>d', [
    ['Close to the limit', 'u.rps=7000', 'ok', 'Nothing fails, but look at the answer time. Shortly before the limit requests start to wait for each other.'],
    ['One server down', 's2.off=1', 'ok', 'Two boxes side by side: both must fail before users notice.'],
    ['Database down', 'd.off=1', 'bad', 'This box has no second one. A chain is only as available as its weakest part.']]],
  'estimation': ['u:Users:users:0,1:rps=1200;s:Servers:server:1,1;c:Cache:cache:2,0;d:Database:sql:2,2', 'u>s s>c s>d', [
    ['100 million requests a day', 'u.rps=1160', 'ok', '100 million divided by 86,400 seconds is about 1,160 per second. One small server is enough.'],
    ['The same day, at its busiest hour', 'u.rps=5800', 'ok', 'The peak is often two to five times the average. Always plan for the peak.'],
    ['A billion requests a day, at the peak', 'u.rps=58000', 's!', 'Ten times more, and now you need real numbers: 58,000 divided by 10,000 per server is six servers, and one or two to spare.'],
    ['The answer of the calculation', 'u.rps=58000 s.x=8 d.cpu=16 d.ram=64', 'ok', 'Eight servers and a database with 16 CPUs. The cache keeps nine of ten reads away.']]],
  'api-design': ['m:Mobile app:users:0,0:rps=3000;w:Web app:users:0,2:rps=3000;g:API gateway:gate:1,1;s:API servers:server:2,1:x=2;d:Database:sql:3,1', 'm>g w>g g>s s>d', [
    ['Three small calls instead of one', 'm.rps=9000 w.rps=9000', 'g!', 'If a page needs three requests, everything behind it gets three times the load. One well cut call is cheaper.'],
    ['Each call asks the database five times', '-s>d +s>d:a500', 'd!', 'A list with one extra question for each row looks harmless in the code. The database feels every one of them. Ask for all rows at once.'],
    ['A cache for the answers', 'm.rps=5000 w.rps=5000 d.cpu=4 d.ram=16', 'ok', 'GET requests may be kept and repeated without harm. That is one reason to use the right method.']]],
  'pagination': ['u:Readers:users:0,1:rps=4000,read=98;s:Servers:server:1,1;d:Database:sql:2,1', 'u>s s>d', [
    ['Offset: page 1,000 reads all pages before it', '-s>d +s>d:r400', 'd>', 'A far page with OFFSET makes the database read and throw away many rows. Here each request costs four times as much.'],
    ['A cursor again', 'u.rps=9000', 'ok', 'With “everything after ID 812” each page costs the same, however far you go. More than double the readers are no problem.'],
    ['Far more readers', 'u.rps=9000 -s>d +s>d:r400', 'd!', 'Double the readers and expensive pages: the database crashes.']]],
  'realtime': ['u:Asking again and again:users:0,0:rps=8000,read=100;s:Server:server:1,0;d:Database:sql:2,0;v:With an open line:users:0,2:rps=2000,read=50;l:Live server:ws:1,2;m:New messages:stream:2,2;w:Save messages:worker:3,2:cpu=8,ram=8', 'u>s s>d v>l l>m:w m>w', [
    ['Ask every second instead of every five', 'u.rps=40000', 's!', 'Polling: most answers are “nothing new”, and all of them cost work.'],
    ['Same number of people, open lines', 'u.rps=0 v.rps=10000', 'ok', 'Only real messages travel now. The live server is far from its limit.'],
    ['The live server breaks', 'l.off=1', 'bad', 'All open lines are cut at once. The phones must connect again, best not all in the same second.']]],
  'webhooks': ['e:Shop events:timer:0,1:rps=800;s:Server:server:1,1;q:Webhooks to send:queue:2,1;w:Senders:worker:3,1;x:Servers of the customers:ext:4,1', 'e>s s>q q>w w>x', [
    ['A sale: 1,500 events per second', 'e.rps=1500', 'x>', 'The senders are fast enough, but the other side takes only 1,000 per second. Send slower and try the rest again later.'],
    ['Slower senders', 'e.rps=1500 w.cpu=1', 'q+', 'Now nothing is lost. The events wait in the queue and arrive later. That is usually what you want.'],
    ['The customers are down', 'x.off=1', 'q+', 'Each call fails, so the events stay in the queue. A good sender tries again after one minute, ten minutes, an hour.']]],

  /* ---- handling traffic ---- */
  'load-balancing': ['u:Users:users:0,1:rps=13000;lb:Load balancer:lb:1,1;s1:Server 1:server:2,0;s2:Server 2:server:2,1;s3:Server 3, older:server:2,2:cpu=1,ram=1;c:Cache:cache:3,0;d:Database:sql:3,1:cpu=8,ram=32', 'u>lb lb>s1 lb>s2 lb>s3 s1>c s2>c s3>c s1>d s2>d s3>d', [
    ['Everybody gets the same share', 'u.rps=22000 lb.algo=rr', 's3!', 'Round robin gives the small server as much as the others. It crashes, and then the two others get its part too.'],
    ['Share by what is free', 'u.rps=22000 lb.algo=least', 'ok', 'Same servers, same traffic. The small one gets half as much, and all stay up.'],
    ['Lose server 1', 's1.off=1 u.rps=14000 lb.algo=least', 'ok', 'The balancer notices it after two seconds and leaves it out.']]],
  'proxies-gateway': ['m:Mobile app:users:0,0:rps=3000;w:Web app:users:0,2:rps=3000;g:API gateway:gate:1,1;a:User service:server:2,0;o:Order service:server:2,1;p:Payment service:server:2,2;d:Orders:sql:3,1', 'm>g w>g g>a:50 g>o:40 g>p:10 o>d', [
    ['Lose the payment service', 'p.off=1', 'bad', 'Only one of ten requests fails. The gateway sends each request to its own service, so the rest works on.'],
    ['Lose the gateway', 'g.off=1', 'bad', 'One front door is comfortable, until it is closed. Run at least two.'],
    ['Three times the traffic', 'm.rps=9000 w.rps=9000', 'g!', 'The gateway checks every request, so it is the first to be full.']]],
  'service-discovery': ['u:Orders coming in:users:0,1:rps=9000,read=50;o:Order service:server:1,1;lb:Load balancer:lb:2,1;r:Who is alive?:coord:2,0;p1:Payment 1:server:3,0:cpu=1,ram=1;p2:Payment 2:server:3,1:cpu=1,ram=1;p3:Payment 3:server:3,2:cpu=1,ram=1', 'u>o o>lb o>r:1 lb>p1 lb>p2 lb>p3', [
    ['Payment 2 vanishes', 'p2.off=1', 'ok', 'It sends no sign of life, so it leaves the list. The other two take over.'],
    ['Two of three vanish', 'p2.off=1 p3.off=1', 'p1!', 'Discovery only finds servers. It cannot make the last one stronger.'],
    ['A new, larger payment server', 'u.rps=9900 p3.cpu=4 p3.ram=4 lb.algo=least', 'ok', 'It joins the list, and nobody had to change an address by hand.']]],
  'cdn': ['u:Users:users:0,1:rps=20000,read=99;c:CDN:cdn:1,1:hit=90;o:Origin server:server:2,1;b:Files:blob:3,1', 'u>c c>o o>b', [
    ['Nothing is in the CDN', 'c.hit=0', 'o!', 'All 20,000 requests travel to the origin. It crashes. This happens in reality when you empty the whole CDN at once.'],
    ['95 of 100 come from the CDN', 'c.hit=95 u.rps=100000', 'ok', 'Five times the users, and the origin sees only a few thousand requests.'],
    ['The origin is down', 'o.off=1', 'bad', 'Nine of ten users notice nothing at all. Only files that are not in the CDN fail.']]],
  'rate-limiting': ['u:Users:users:0,0:rps=3000;x:One wild script:bots:0,2:rps=30000;l:Rate limiter:limit:1,1:max=8000;s:Server:server:2,1;d:Database:sql:3,1', 'u>l x>l l>s s>d', [
    ['Remove the limiter', '-u>l -x>l +u>s +x>s', 's!', 'One script takes all the room, and normal users get errors.'],
    ['A limit that is too tight', 'l.max=2000', 'bad', 'Now real users are refused too. Choose the limit from what the server can do, not from a feeling.'],
    ['A limit that is too high', 'l.max=1000000 x.rps=150000', 's>', 'The limiter lets more through than the server can carry.']]],
  'ddos-protection': ['u:Customers:users:0,0:rps=3000;b:Attackers:bots:0,2:rps=200000;e:Attack shield:shield:1,1;s:Shop:server:2,1;d:Database:sql:3,1:cpu=4,ram=16', 'u>e b>e e>s s>d', [
    ['Without the shield', '-u>e -b>e +u>s +b>s', 's!', 'The shop is flooded. Real customers get no answer, although they do nothing wrong.'],
    ['Ten times more attackers', 'b.rps=900000', 's!', 'Even 2% of 900,000 is too much for this shop. Large attacks need the shield, a limit, and a cache together.'],
    ['Shield that knows them better', 'b.rps=900000 e.block=100', 'ok', 'All of the attack stops far away from the shop.']]],
  'traffic-spikes': ['u:Users:users:0,1:rps=2500,read=60;lb:Load balancer:lb:1,1;s:Servers:server:2,1:x=3;c:Cache:cache:3,0;d:Database:sql:3,1:cpu=8,ram=32;q:Queue:queue:3,2;w:Workers:worker:4,2:cpu=4,ram=8', 'u>lb lb>s s>c s>d:r s>q q>w', [
    ['Ten times the traffic for ten seconds', 'u.shape=spike', 'ok', 'Three servers do 30,000, the cache takes the reads, and the queue takes the writes. Watch the line grow and shrink again.'],
    ['The same spike with one server', 'u.shape=spike s.x=1', 's!', 'The spike is over before new servers could start. You must have some room in advance.'],
    ['Grow alone, from one server', 'u.shape=spike s.x=1 s.auto=6', 's!', 'Auto scaling needs some seconds, and the spike does not wait. It helps against slow growth, less against a sudden rush.']]],
  'multi-region': ['a:Asha in India:users:0,0:rps=4000;b:Ben in the UK:users:0,2:rps=4000;n:DNS:dns:1,1;s1:Mumbai:server:2,0;s2:London:server:2,2;d1:Data in Mumbai:sql:3,0;d2:Copy in London:copy:3,2', 'a>n b>n n>s1 n>s2 s1>d1 s2>d1:w s2>d2 s1>d2 d1>d2', [
    ['The servers in Mumbai fail', 's1.off=1', 'ok', 'After some seconds DNS sends everybody to London. One region must be able to carry both.'],
    ['Mumbai fails on a busy day', 's1.off=1 a.rps=9000 b.rps=9000', 's2!', 'London gets everything and crashes too. Plan each region for the traffic of both.'],
    ['Only the database in Mumbai fails', 'd1.off=1', 'ok', 'Writes stop for some seconds. Then the copy in London becomes the main database.']]],
  'async-requests': ['u:Users:users:0,1:rps=500,read=80;s:API:server:1,1;d:State of the jobs:sql:2,0;q:Jobs:queue:2,2;w:Workers:worker:3,2:p=mail,x=2;b:Results:blob:3,1', 'u>s s>d s>q q>w w>b', [
    ['Do the slow work in the API instead', 's.work=heavy u.rps=2000', 's!', 'The API is busy with slow work and has no time left to say “got it”.'],
    ['Far more jobs than workers', 'u.rps=4000', 'q+', 'The API stays fast. Only the results come later, and the user sees “still working”.'],
    ['More workers', 'u.rps=4000 w.x=6', 'ok', 'Six copies keep up with 800 jobs per second. The API was not touched.']]],

  /* ---- data and storage ---- */
  'sql-vs-nosql': ['u:Users:users:0,1:rps=6000,read=80;s:Servers:server:1,1;a:Orders in SQL:sql:2,0:cpu=4,ram=16;b:Carts in NoSQL:nosql:2,2:p=cas', 'u>s s>a:50 s>b:50', [
    ['Many more writes', 'u.read=0 u.rps=9500', 'a>', 'The SQL database checks its rules at each write and is full first. Cassandra only appends and stays calm.'],
    ['More machines for NoSQL', 'u.rps=9000 b.x=3', 'ok', 'It grows by adding machines. A SQL database usually gets a larger machine or read copies instead.'],
    ['Lose the SQL database', 'a.off=1', 'bad', 'There is only one main database. Cassandra would go on with the machines that are left.']]],
  'normalization': ['u:Readers:users:0,1:rps=2000,read=95;s:Server:server:1,1;d:Clean tables:sql:2,1', 'u>s s>d', [
    ['Each page joins four tables', 'u.rps=4500 -s>d +s>d:a300', 'd>', 'Clean tables mean several lookups for one page. At this traffic the lookups add up.'],
    ['Copy on purpose: one lookup', 'u.rps=4500', 'ok', 'The page is stored once more in a ready form. Reading is cheap again.'],
    ['The other side: many changes', 'u.rps=4500 u.read=60 -s>d +s>d:a200', 'd!', 'Each fact now stands in several places, and every change must be written to all of them. Copy only what is read often and changed rarely.']]],
  'indexing': ['u:Users:users:0,1:rps=4000,read=95;s:Server:server:1,1;d:Database:sql:2,1', 'u>s s>d', [
    ['Without an index', '-s>d +s>d:a500', 'd!', 'The database reads many rows for each question. Here a query costs five times as much, and it crashes. Real tables are often far worse.'],
    ['A larger machine instead of an index', '-s>d +s>d:a500 d.cpu=8 d.ram=32', 'ok', 'It works, for four times the price, and only until the table grows again.'],
    ['With the index, twice the users', 'u.rps=8000', 'ok', 'The small machine is enough.']]],
  'connection-pooling': ['u:Users:users:0,1:rps=6000;s:20 small servers:server:1,1:x=20,cpu=1,ram=1,pool=8;p:Connection pooler:pool:2,1;d:Database:sql:3,1', 'u>s s>p p>d', [
    ['Without the pooler', '-s>p +s>d', 'ok', '20 servers with 8 lines each are 160. The database allows 200. It just fits.'],
    ['Without the pooler, 50 servers', '-s>p +s>d s.x=50', 'bad', 'More servers made it worse: 400 lines wanted and 200 allowed. The database has time, but it turns people away.'],
    ['With the pooler, 50 servers', 's.x=50', 'ok', 'The servers talk to the pooler, and the database sees only 20 lines.']]],
  'transactions-acid': ['u:Buyers:users:0,1:rps=2500,read=60;s:Shop:server:1,1;d:Orders and money:sql:2,1', 'u>s s>d', [
    ['Everybody buys', 'u.read=5', 'd>', 'A transaction must reach the disk before it counts. That is why a database does far fewer writes than reads.'],
    ['Faster writes', 'u.read=5 d.cpu=4 d.ram=16', 'ok', 'Twice the machine, about twice the transactions.'],
    ['The database dies in the middle', 'd.off=1', 'bad', 'Orders fail completely, and none is half done. After the restart the log repairs the rest.']]],
  'isolation-levels': ['u:Buyers:users:0,1:rps=1500,read=50;s:Shop:server:1,1;d:Seats and money:sql:2,1', 'u>s s>d', [
    ['Strictest level: some must try again', '-s>d +s>d:a180', 'ok', 'With SERIALIZABLE the database stops transactions that get in each other’s way, and they run again. Here that is 80% more work.'],
    ['Strictest level on a busy day', 'u.rps=3000 -s>d +s>d:a180', 'd>', 'The repeated work is now too much. Use the strict level only where money or seats are at stake.'],
    ['Weaker level on a busy day', 'u.rps=3000', 'ok', 'The same traffic fits. The price: your code must handle lost updates itself.']]],
  'replication': ['u:Users:users:0,1:rps=12000,read=95;s:Servers:server:1,1:x=2;l:Main database:sql:2,1;f1:Read copy 1:copy:3,0;f2:Read copy 2:copy:3,2', 'u>s s>l s>f1 s>f2 l>f1 l>f2', [
    ['The main database dies', 'l.off=1', 'ok', 'Reads go on. Writes fail for about six seconds, then a copy becomes the new main database.'],
    ['Without copies', '-s>f1 -s>f2 -l>f1 -l>f2', 'l>', 'One machine must answer all reads and all writes.'],
    ['Mostly writes', 'u.read=70', 'l!', 'Copies do not help here. Every write goes to the main database first.']]],
  'change-data-capture': ['u:Shop users:users:0,0:rps=3000,read=70;s:Server:server:1,0;d:Database:sql:2,0;l:Change reader:cdc:2,1;q:Changes:stream:1,1;e:Search:search:0,2;c:Cache:cache:1,2;w:Reports:ware:2,2', 'u>s s>d d>l l>q q>e q>c q>w', [
    ['Search is down', 'e.off=1', 'q+', 'The shop does not notice. The changes wait in the stream, and search catches up later. Nothing drifts apart.'],
    ['Write to both places instead', '-d>l +s>e:w e.off=1', 'bad', 'Now the shop itself fails when search is down. Or worse, it saves in one place and not in the other.'],
    ['More writes than the reader can follow', 'u.rps=9500 u.read=20 d.cpu=16 d.ram=64 l.cpu=1', 'l>', 'The copies fall further and further behind the database.']]],
  'sharding': ['u:App:users:0,1:rps=9000,read=40;s:Servers:server:1,1:x=2;r:Shard router:route:2,1;a:Shard 1:sql:3,0:cpu=4,ram=16;b:Shard 2:sql:3,1:cpu=4,ram=16;c:Shard 3:sql:3,2:cpu=4,ram=16', 'u>s s>r r>a r>b r>c', [
    ['Everything in one database', '-r>b -r>c', 'a!', 'The writes alone are more than one machine can take. Read copies would not help.'],
    ['A bad key: most people are in shard 1', '-r>a +r>a:800', 'a>', 'Three machines, and one does 80% of the work. Choose a key that spreads evenly.'],
    ['Shard 2 dies', 'b.off=1', 'bad', 'A third of the users is offline, the others are not. Each shard needs its own copy.']]],
  'caching': ['u:Users:users:0,1:rps=20000,read=97;s:Servers:server:1,1:x=3;c:Cache:cache:2,0:hit=90;d:Database:sql:2,2', 'u>s s>c s>d', [
    ['The cache dies', 'c.off=1', 'd!', 'The database suddenly gets ten times more reads and crashes. A cache can become something you cannot live without.'],
    ['Only half of the answers are in the cache', 'c.hit=50', 'd>', 'The difference between 50% and 90% looks small, but the database gets five times as many questions.'],
    ['99% from the cache', 'c.hit=99 u.rps=28000', 'ok', 'Eight thousand more requests per second, and the database hardly notices.']]],
  'cache-eviction': ['u:Users:users:0,1:rps=18000,read=97;s:Servers:server:1,1:x=3;c:Cache:cache:2,0:hit=90;d:Database:sql:2,2', 'u>s s>c s>d', [
    ['A popular key runs out: stampede', 'c.hit=30', 'd!', 'Thousands ask for the same thing in the same moment, and all of them go to the database. Let one refill it, and the others wait.'],
    ['The cache is too small', 'c.hit=50', 'd>', 'Good entries are thrown out too early and must be read again.'],
    ['Survive a stampede', 'c.hit=30 d.cpu=8 d.ram=32', 'ok', 'It works with a database four times as large, but a lock on the key is much cheaper.']]],
  'blob-storage': ['u:Users:users:0,1:rps=5000,read=95;c:CDN:cdn:1,2;a:API server:server:1,0;d:Names of the files:sql:2,0;b:Object storage:blob:2,2;q:New files:queue:3,1;w:Make small pictures:worker:4,1:p=pic,x=8,cpu=8,ram=8', 'u>c:80 u>a:20 a>d c>b a>q q>w w>b', [
    ['Send the files through your server', '-u>c -u>a +u>a +a>b a.work=heavy', 'a!', 'Large files keep the server busy, and it has no time left for its real work. Let people send and load files directly.'],
    ['A folder with too much traffic', 'u.rps=80000 c.hit=20', 'b>', 'One folder can give out about 5,500 files per second. The CDN must keep most requests away.'],
    ['Spread over ten folders', 'u.rps=30000 c.hit=20 b.x=10 d.cpu=8 d.ram=32 w.x=24', 'ok', 'The limit counts for each folder, so ten of them can do ten times as much.']]],
  'storage-engines': ['u:Sensors:things:0,1:rps=3000;s:Server:server:1,1;b:B-tree (PostgreSQL):sql:2,0:cpu=4,ram=16;l:LSM tree (Cassandra):nosql:2,2:p=cas', 'u>s s>b s>l', [
    ['Three times the writes', 'u.rps=9000', 'b!', 'The B-tree must change pages in many places. The LSM tree writes one after another and has room left.'],
    ['Mostly reads instead', 'u.read=95 u.rps=12000 s.x=2', 'l>', 'Now the picture turns. For reads the B-tree is the faster one of the two.'],
    ['More machines for the LSM tree', 'u.rps=9000 l.x=3 -s>b', 'ok', 'Writes spread over the machines, and none is near its limit.']]],
  'time-series-db': ['t:Sensors:things:0,1:rps=30000;s:Collectors:server:1,1:x=4;q:Values:stream:2,1;d:Time-series store:tsdb:3,1;p:People with charts:users:3,0:rps=50,read=100;v:Chart page:server:4,0', 't>s s>q q>d p>v v>d', [
    ['The store is down', 'd.off=1', 'q+', 'The values wait in the stream, and nothing is lost. By the way: a normal SQL database of this size writes about 4,000 per second, not 30,000.'],
    ['Many people open large charts', 'p.rps=600', 'd>', 'Writing is cheap here, large questions are not. Keep averages per minute ready for the charts.'],
    ['Three times the sensors', 't.rps=100000 s.x=12', 'q+', 'The store is full first. It needs a second machine, or the sensors must send less often.']]],
  'row-column-stores': ['u:Shop users:users:0,0:rps=5000;b:Boss with reports:users:0,2:rps=5,read=100;s:Shop:server:1,0;d:Row store:sql:2,0;e:Change reader:cdc:3,0;r:Report page:server:1,2;w:Column store:ware:3,2', 'u>s s>d d>e e>w b>r r>w', [
    ['Reports on the shop database', '-r>w +r>d:r300000', 'd!', 'One report reads millions of rows. A few of them together stop the whole shop.'],
    ['Many reports on the column store', 'b.rps=100', 'ok', 'Reports have their own store. The shop does not notice them.'],
    ['The shop on the column store', '-s>d +s>w', 'w!', 'A column store answers few large questions well, and many small ones badly.']]],
  'data-lake-warehouse': ['u:Shop users:users:0,0:rps=4000,read=80;a:Shop app:server:1,0;d:App database:sql:2,0;q:Events:stream:2,1;l:Lake, raw files:blob:3,2;f:Clean and load:flow:3,1;w:Warehouse:ware:4,1;p:Analysts:users:4,0:rps=5,read=100;r:Dashboard:server:5,0', 'u>a a>d a>q:a q>f f>w q>l:5 p>r r>w', [
    ['The warehouse is down', 'w.off=1', 'ok', 'Only the analysts notice it. The shop sells on, and the raw files are safe in the lake.'],
    ['Analysts ask far more', 'p.rps=300', 'w>', 'Large questions are expensive. Prepare the common answers once per night.'],
    ['Loading stops', 'f.off=1', 'q+', 'The events wait. When the job is back, it catches up.']]],
  'search-index': ['u:Users:users:0,1:rps=1500,read=98;s:Server:server:1,1;i:Search index:search:2,0;d:Database:sql:2,2;c:Change reader:cdc:3,2;q:Changes:queue:4,1;w:Index writer:worker:4,0', 'u>s s>i s>d d>c c>q q>w w>i', [
    ['Search with LIKE in the database', '-s>i -s>d +s>d:a900', 'd!', 'The database must read every row and look for the word. The index already knows where each word is.'],
    ['More searches', 'u.rps=3500', 'i!', 'A search costs far more than reading one row. Give the index more machines.'],
    ['Three index machines', 'u.rps=3500 i.x=3', 'ok', 'Copies of the index answer side by side.']]],

  /* ---- distributed systems ---- */
  'cap-theorem': ['u:Users:users:0,1:rps=5000,read=80;s:Servers:server:1,1;a:Main database:sql:2,0;b:Copy on the other side:copy:2,2', 'u>s s>a s>b a>b', [
    ['The main side is cut off', 'a.off=1', 'ok', 'For six seconds writes are refused: that is choosing correct answers. Then the copy takes over: that is choosing to answer, and the last writes may be missing.'],
    ['The copy is cut off', 'b.off=1', 'ok', 'The main database carries everything alone. Its answers are always the newest.'],
    ['The copy is cut off on a busy day', 'b.off=1 u.rps=9900', 'a>', 'Being correct has a price: a single machine must do all the work.']]],
  'consistency-models': ['u:Users:users:0,1:rps=9000,read=95;s:Servers:server:1,1;a:Main database:sql:2,0;b:Read copy:copy:2,2', 'u>s s>a s>b a>b', [
    ['Always the newest: read from the main database', '-s>b', 'a>', 'Everybody sees the newest value, but one machine must answer all.'],
    ['A little old is fine: read from the copy', 'u.rps=9500', 'ok', 'The main database only writes and has much room. A reader may see a value from a moment ago.'],
    ['A larger main database', '-s>b a.cpu=4 a.ram=16', 'ok', 'Strong consistency is possible. It only costs more.']]],
  'consistent-hashing': ['u:App:users:0,1:rps=12000,read=98;s:Servers:server:1,1:x=2;r:Ring:route:2,1;a:Cache 1:cache:3,0;b:Cache 2:cache:3,1;c:Cache 3:cache:3,2;d:Database:sql:4,1', 'u>s s>r r>a r>b r>c a>d b>d c>d', [
    ['Simple hashing: a new server moves nearly all keys', 'a.hit=5 b.hit=5 c.hit=5', 'd>', 'Almost nothing is where it was, so nearly every question goes to the database.'],
    ['Consistent hashing: only a quarter moves', 'a.hit=68 b.hit=68 c.hit=68', 'ok', 'Most keys stay in their place. The database feels it, but it holds.'],
    ['An uneven ring', 'u.rps=400000 s.x=50 r.cpu=32 r.ram=32 a.hit=99 b.hit=99 c.hit=99 -r>a +r>a:400', 'a>', 'Without virtual nodes one cache can own a much larger part of the ring than the others.']]],
  'quorum': ['u:Clients:users:0,1:rps=4000,read=70;k:Coordinator:server:1,1;a:Copy A:nosql:2,0:p=cas;b:Copy B:nosql:2,1:p=cas;c:Copy C:nosql:2,2:p=cas', 'u>k k>a k>b k>c:50', [
    ['Wait for all three', '-k>c +k>c c.off=1', 'bad', 'When every copy must answer, one broken copy stops everything.'],
    ['Two of three are enough', '-k>c c.off=1', 'ok', 'A and B answer, so nobody notices that C is gone. When it is back, it gets the values that it missed.'],
    ['Ask one copy only', '-k>b -k>c', 'a<', 'Fast and cheap, but this copy may not know the newest value.']]],
  'consensus-raft': ['u:Clients:users:0,1:rps=5000,read=70;s:Servers:server:1,1;l:Three machines that agree:coord:2,1;d:Data:nosql:2,2:p=cas', 'u>s s>l:20 s>d', [
    ['Put all data through the vote', '-s>l +s>l:a900 u.rps=9000', 'l>', 'Each write must be confirmed by most of the machines. Keep small, important things there, such as who leads. Not all of your data.'],
    ['The group loses its majority', 'l.off=1', 'bad', 'With two of three machines gone nobody may decide. Everything that needs a decision stops, the rest goes on.'],
    ['Only the important part', 'u.rps=9000', 'ok', 'One request of five needs the vote, and the group has much room.']]],
  'distributed-transactions': ['u:Buyers:users:0,1:rps=800,read=40;o:Orchestrator:server:1,1;a:Orders:sql:2,0;s:Stock:sql:2,1;q:Later steps:queue:2,2;w:Payment worker:worker:3,2:p=mail,x=3;p:Payment provider:ext:4,2', 'u>o o>a o>s o>q q>w w>p', [
    ['The payment provider is down', 'p.off=1', 'q+', 'Orders are still taken, and the payment steps wait. If a payment fails for good, a saga undoes the steps before it: it gives the stock back.'],
    ['All in one step (two-phase commit)', '-o>q +o>p p.off=1', 'bad', 'Every service must be alive at the same moment. One that fails stops the whole order.'],
    ['Stock is down', 's.off=1', 'bad', 'This step is part of the request itself, so the order fails at once.']]],
  'idempotency': ['u:Phones:users:0,1:rps=2500,read=50,retry=3;s:Payment API:server:1,1;k:Keys seen before:cache:2,0;d:Payments:sql:2,2', 'u>s s>k s>d', [
    ['The database gets too slow', 'd.cpu=1 d.ram=2', 'd!', 'Failed requests are sent up to three times more. The small overload becomes a large one. The key makes sure that nobody pays twice.'],
    ['The same without repeating', 'd.cpu=1 d.ram=4 u.retry=0', 'd>', 'Still too much, but the load does not grow by itself. Wait longer after each try.'],
    ['Enough room', 'd.cpu=4 d.ram=16', 'ok', 'Repeated requests are rare, and each is recognised by its key.']]],
  'distributed-locks': ['u:Buyers:users:0,1:rps=3000,read=50;s:Servers:server:1,1;l:Lock service:coord:2,0:cpu=2,ram=4;d:Stock:sql:2,2', 'u>s s>l:w s>d', [
    ['The lock service is down', 'l.off=1', 'bad', 'Reading works, but nobody may change anything. The lock is now a box that everything depends on.'],
    ['Take a lock for reading too', '-s>l +s>l:a u.rps=9000 u.read=80 d.cpu=8 d.ram=32 l.cpu=1', 'l>', 'Locks are slow. Take them only where two people could really get in each other’s way.'],
    ['Let the database decide', '-s>l', 'ok', 'An UPDATE with a condition (“only if one is left”) needs no lock service at all.']]],
  'gossip': ['u:Clients:users:0,1:rps=13000,read=60;lb:Any node:lb:1,1;a:Node A:nosql:2,0:p=cas,cpu=2,ram=8;b:Node B:nosql:2,1:p=cas,cpu=2,ram=8;c:Node C:nosql:2,2:p=cas,cpu=2,ram=8', 'u>lb lb>a lb>b lb>c', [
    ['Node B is silent', 'b.off=1', 'a>', 'The neighbours notice it within seconds and tell each other. The two others now carry more than they can.'],
    ['Node B is silent, with room to spare', 'b.off=1 u.rps=6000', 'ok', 'A cluster should run so that it survives the loss of a node.'],
    ['Larger nodes', 'b.off=1 a.cpu=4 a.ram=16 c.cpu=4 c.ram=16', 'ok', 'There is no boss that could fail. Every node knows after a short time who is alive.']]],
  'unique-ids': ['u:Users:users:0,1:rps=8000,read=50;s:Servers:server:1,1:x=2;i:ID service:ids:2,0:p=snow;d:Database:nosql:2,2:p=cas', 'u>s s>i:w s>d', [
    ['One counter in a SQL database is gone', 'i.off=1', 'bad', 'Reading works, but nothing new can be created. A single place that gives out numbers stops everybody.'],
    ['Many more new things', 'u.rps=19000 u.read=0 d.x=3', 'ok', 'Each machine makes its own numbers from the time, its own number and a counter. Nobody has to ask anybody.'],
    ['The servers make the IDs themselves', '-s>i', 'ok', 'With a random UUID or a Snowflake ID in the server the box is not needed at all.']]],
  'logical-clocks': ['a:Users in Asia:users:0,0:rps=3000,read=60;b:Users in Europe:users:0,2:rps=3000,read=60;s1:Server Asia:server:1,0;s2:Server Europe:server:1,2;d:Shared store:nosql:2,1:p=cas', 'a>s1 b>s2 s1>d s2>d', [
    ['Europe is offline', 's2.off=1', 'bad', 'Asia goes on writing. When Europe is back, both have changes that did not know of each other. A vector clock shows exactly that.'],
    ['Both write much more', 'a.rps=9000 b.rps=9000 a.read=10 b.read=10', 'd>', 'More writes at the same time mean more pairs whose order nobody can tell from the clock on the wall.'],
    ['A larger store', 'a.rps=9000 b.rps=9000 a.read=10 b.read=10 d.x=2', 'ok', 'Speed is easy to buy. The right order is not, it needs the counters.']]],
  'bloom-filter': ['u:Users:users:0,1:rps=9000,read=98;s:Server with the filter:server:1,1;d:Database:sql:2,1', 'u>s s>d:a45', [
    ['Without the filter', '-s>d +s>d:a', 'ok', 'Every question goes to the database, also the many for things that do not exist. It is nearly full now.'],
    ['Without the filter on a small machine', '-s>d +s>d:a d.cpu=1 d.ram=4', 'd!', 'Most of these questions had the answer “not here”. The database crashed for nothing.'],
    ['With the filter on the same small machine', '-s>d +s>d:a40 d.cpu=1 d.ram=4', 'ok', 'A few megabytes in the server answer “surely not here” for most of them.']]],
  'approximate-counting': ['u:Views:things:0,1:rps=9000;s:Servers:server:1,1;q:Events:stream:2,1;f:Count in small memory:flow:3,1;c:Results:cache:4,1', 'u>s s>q q>f f>c:5', [
    ['Count exactly, on a machine with little memory', 'f.ram=1', 'q+', 'An exact count of different visitors must remember every one of them. The memory is full, and the events pile up. A sketch needs only a few kilobytes.'],
    ['Ten times the views', 'u.rps=90000 s.x=12', 'q+', 'One machine for counting is not enough now, and the results get old.'],
    ['Two counting machines', 'u.rps=90000 s.x=12 f.x=2', 'ok', 'Sketches can be added together, so the work is easy to split.']]],

  /* ---- architecture ---- */
  'message-queues': ['u:Shop:users:0,1:rps=1000,read=20;s:Server:server:1,1;q:Queue:queue:2,1;w:Workers:worker:3,1;d:Database:sql:4,0;x:Dead letters:blob:3,2', 'u>s s>q q>w w>d q>x:1', [
    ['The workers stop', 'w.off=1', 'q+', 'Nothing is lost. The jobs wait, and the shop goes on selling.'],
    ['Too many jobs', 'u.rps=5000', 'q+', 'The line grows by some thousand jobs every second. A queue helps against short rushes, not against too few workers.'],
    ['Three workers', 'u.rps=5000 w.x=3 d.cpu=8 d.ram=32', 'ok', 'Workers do not know each other, so you can simply add more.'],
    ['Without a queue', 'u.rps=5000 -s>q +s>w', 'w!', 'Now the workers get everything at once, and the shop fails together with them.']]],
  'event-streaming': ['u:Users:users:0,1:rps=8000,read=0;s:Servers:server:1,1;k:Event stream:stream:2,1;a:Search:worker:3,0:cpu=8,ram=16;b:Statistics:flow:3,1;c:Mail:worker:3,2:cpu=8,ram=16;w:Warehouse:ware:4,1', 'u>s s>k k>a k>b k>c b>w', [
    ['Mail stops for a while', 'c.off=1', 'k+', 'The events stay in the log. Search and statistics do not notice anything, and mail continues later at the same place.'],
    ['Statistics on a small machine', 'b.cpu=1 b.ram=1', 'k+', 'Statistics falls behind, and the others keep their speed. Each reader has its own position in the log.'],
    ['One hundred thousand events per second', 'u.rps=100000 s.x=14', 'k+', 'Kafka takes them easily. The readers are the slow part.']]],
  'workflow-engines': ['u:Orders:users:0,1:rps=400,read=50;s:API:server:1,1;d:State of each order:sql:2,0;q:Next steps:queue:2,1;w:Step workers:worker:3,1:p=mail,x=2;p:Payment:ext:4,0;m:Mail:mail:4,2', 'u>s s>d s>q q>w w>d w>p w>m', [
    ['The workers crash', 'w.off=1', 'q+', 'Each order remembers its last finished step. When the workers are back, they go on from there and not from the start.'],
    ['Mail is down', 'm.off=1', 'ok', 'Orders go on. The mail step is tried again later.'],
    ['Three times the orders', 'u.rps=1500', 'q+', 'Steps wait, but no order is forgotten. Add workers.']]],
  'microservices': ['u:Users:users:0,1:rps=9000;g:Gateway:gate:1,1;s:Search:server:2,0;o:Orders:server:2,1;p:Payments:server:2,2;i:Search index:search:3,0:x=3;d:Orders DB:sql:3,1;e:Payments DB:sql:3,2', 'u>g g>s:20 g>o:60 g>p:20 s>i o>d p>e', [
    ['Payments is down', 'p.off=1', 'bad', 'One of five requests fails. Search and orders do not notice. In one large program everything would be gone.'],
    ['Many people search', '-g>s +g>s:300', 'i>', 'You can now make only the search larger, and leave the rest as it is.'],
    ['Search with more machines', '-g>s +g>s:300 i.x=8 s.x=2', 'ok', 'Only this part grew. That is the main reason for small services.']]],
  'containers-kubernetes': ['u:Users:users:0,1:rps=9000;lb:Ingress:lb:1,1;s:Pods:server:2,1:cpu=1,ram=1,x=3,auto=12;c:Cache:cache:3,0;d:Database:sql:3,2:cpu=4,ram=16', 'u>lb lb>s s>c s>d', [
    ['Slowly growing traffic', 'u.shape=grow', 'ok', 'When the pods are more than 70% busy, new ones start. Watch the number at the corner.'],
    ['Growing traffic without auto scaling', 'u.shape=grow s.auto=0', 's!', 'The crashed pods are started again, but three are just not enough. Restarting is no cure for overload.'],
    ['A sudden rush', 'u.rps=2500 u.shape=spike', 's!', 'New pods need some seconds. For a sudden rush you must have pods ready before it starts.']]],
  'serverless': ['u:Users:users:0,1:rps=2000,read=80;g:API gateway:gate:1,1:p=aws;f:Function:fn:2,1;d:DynamoDB:nosql:3,0;b:Files:blob:3,2', 'u>g g>f f>d f>b:20', [
    ['Suddenly ten times the traffic', 'u.rps=20000', 'g>', 'No server crashes, but your account has a limit. Requests above it are refused with “too many requests”.'],
    ['The same traffic, with higher limits', 'u.rps=15000 g.p=kong g.cpu=8 g.ram=8 f.x=3', 'ok', 'Limits of a cloud account can be raised, but you must ask before the rush and not during it.'],
    ['Traffic for one hour a day', 'u.rps=200', 'ok', 'Look at the price: you pay for each request, and nothing while nobody comes.']]],
  'circuit-breaker': ['u:Users:users:0,1:rps=4000;s:Shop:server:1,1;d:Products:sql:2,0;b:Breaker:breaker:2,2;r:Reviews:server:3,2:cpu=1,ram=1', 'u>s s>d s>b b>r', [
    ['Reviews are down', 'r.off=1', 'ok', 'After a few errors the breaker opens. The shop shows the page without reviews and does not wait.'],
    ['Reviews are down, without the breaker', '-s>b +s>r r.off=1', 'bad', 'A page without reviews would be fine. But now every page fails, because of a part that hardly matters.'],
    ['Reviews are overloaded', 'u.rps=6000 r.p=py', 'r>', 'The breaker gives the weak service time to recover, and then tries it again.']]],
  'auth-security': ['u:Users:users:0,1:rps=5000;g:Gateway:gate:1,1;a:Login service:auth:2,0;s:Servers:server:2,1;d:Database:sql:3,1', 'u>g g>a:2 g>s:98 s>d', [
    ['Ask the login service at each request', '-g>a -g>s +g>s +s>a:a', 'a!', 'Checking a password or a session each time is slow. The login service becomes the limit of the whole system.'],
    ['Signed tokens', '-g>a -g>s +g>s +s>a:a a.p=jwt', 'ok', 'A server can check the signature alone, with a little arithmetic. No question to a database is needed.'],
    ['Monday morning: everybody logs in', '-g>a +g>a:12', 'a>', 'Logins are expensive on purpose, so that nobody can try millions of passwords. Plan for the morning.']]],
  'observability': ['u:Users:users:0,1:rps=6000;s:Servers:server:1,1;d:Database:sql:2,0;m:Monitoring:watch:2,2;p:Phone:push:3,2', 'u>s s>d s>m m>p:1', [
    ['Monitoring is down', 'm.off=1', 'ok', 'Users notice nothing, and you are blind. Somebody must watch the monitoring too.'],
    ['Something is slow. What?', 'u.rps=8700', 'd>', 'Everything is “up”, but answers are slow. The load of each box shows the reason: the database is just over its limit.'],
    ['Log every small thing', '-s>m +s>m:1000 m.cpu=2 m.ram=4 u.rps=8000', 'm>', 'Ten log lines for each request are more traffic than the users make. Keep a sample.']]],
  'slo-error-budget': ['u:Users:users:0,1:rps=5000;lb:Load balancer:lb:1,1;s:Servers:server:2,1:x=2;d:Main database:sql:3,0;r:Read copy:copy:3,2', 'u>lb lb>s s>d s>r d>r', [
    ['The main database fails', 'd.off=1', 'ok', 'Some seconds of failed writes. With 99.9% you may lose 43 minutes a month, so this costs only a little of the budget.'],
    ['One hour at the limit', 'u.rps=21000', 's>', 'Look at the share of answered requests. Each failed one is taken from the budget.'],
    ['Both databases fail', 'd.off=1 r.off=1', 'bad', 'Now the budget runs out quickly. Stop new releases and repair first.']]],
  'batch-stream': ['u:Events:things:0,1:rps=15000;s:Collectors:server:1,1:x=2;k:Event stream:stream:2,1;f:Stream job:flow:3,0;c:Live numbers:cache:4,0;b:Raw files:blob:3,2;j:Nightly job:worker:4,2:x=2;w:Warehouse:ware:5,1', 'u>s s>k k>f f>c:5 k>b:5 b>j j>w', [
    ['The stream job stops', 'f.off=1', 'k+', 'The live numbers stand still. The raw files are complete, so the nightly job gives the right numbers anyway.'],
    ['Six times the events', 'u.rps=100000 s.x=14', 'k+', 'The stream job cannot follow and falls behind.'],
    ['One more machine for the stream job', 'u.rps=100000 s.x=14 f.x=2', 'ok', 'The events are split by key, so two machines can count side by side.']]],
  'deployment': ['u:Users:users:0,1:rps=16000;lb:Load balancer:lb:1,1;a:Version 1:server:2,0:x=2;b:Version 2:server:2,2:x=1;c:Cache:cache:3,0;d:Database:sql:3,2:cpu=4,ram=16', 'u>lb lb>a lb>b:20 a>c b>c a>d b>d', [
    ['The new version is broken', 'b.off=1', 'ok', 'Only a small part of the users ever saw it. The balancer sends everybody back to version 1.'],
    ['All to the new version at once', '-lb>a -lb>b +lb>b', 'b!', 'One copy is not enough for all users. Start enough copies of the new version before you switch.'],
    ['Blue-green: a full second set', '-lb>a -lb>b +lb>b b.x=2', 'ok', 'Version 1 is still there. If something is wrong, you switch back within seconds.']]],
  'disaster-recovery': ['u:Users:users:0,1:rps=6000;n:DNS:dns:1,1;a:Data centre 1:server:2,0;b:Data centre 2:server:2,2;d:Main database:sql:3,0;r:Copy, far away:copy:3,2;s:Backups:blob:4,0', 'u>n n>a n>b a>d b>d a>r b>r d>r d>s', [
    ['Data centre 1 burns', 'a.off=1 d.off=1', 'ok', 'DNS moves the users and the copy takes over. The seconds of errors are your recovery time (RTO).'],
    ['Without the copy', '-a>r -b>r -d>r r.off=1 d.off=1', 'bad', 'You have backups, but loading them takes hours. Until then there is no service.'],
    ['Data centre 1 burns on the busiest day', 'a.off=1 d.off=1 u.rps=14000', 'b!', 'The second place must be large enough for everybody. Test this before you need it.']]],
  'cqrs-event-sourcing': ['u:Users:users:0,1:rps=9000,read=85;g:Gateway:gate:1,1;w:Write service:server:2,0;e:Event log:stream:3,0;p:Builder of views:worker:4,1:cpu=4,ram=8;v:Ready views:nosql:3,2:p=cas;r:Read service:server:2,2', 'u>g g>w:w g>r:r w>e e>p p>v r>v', [
    ['The builder stops', 'p.off=1', 'e+', 'Writing and reading both work. Only the views get older and older, until the builder is back and catches up.'],
    ['Many more readers', 'u.rps=11000 u.read=98 v.x=2 r.x=2', 'ok', 'Only the reading side grew. Writing was not touched.'],
    ['The views are lost', 'v.off=1', 'bad', 'Reading fails. But the event log has everything, so the views can be built again from the start.']]],
  'multi-tenancy': ['a:Small shops:users:0,0:rps=3000;b:One very large shop:users:0,2:rps=3000;s:App:server:1,1:x=3;r:Which database?:route:2,1;p:Shared database:sql:3,0;o:Own database:sql:3,2', 'a>s b>s s>r r>p:50 r>o:50', [
    ['All in one database', '-r>o', 'ok', 'It works while everybody behaves.'],
    ['All in one database, and the large one has a sale', '-r>o b.rps=20000', 'p!', 'One customer takes everything, and all small shops go down with it. That is the noisy neighbour.'],
    ['Own database, and a sale', '-r>p +r>p:15 -r>o +r>o:85 b.rps=20000 o.cpu=8 o.ram=32', 'ok', 'The large customer pays for a machine of its own. The small ones do not notice the sale.']]],
  'cloud-cost': ['u:Users:users:0,1:rps=5000;lb:Load balancer:lb:1,1;s:Servers:server:2,1:x=12,cpu=4,ram=8;c:Cache:cache:3,0;d:Database:sql:3,2:cpu=32,ram=128', 'u>lb lb>s s>c s>d', [
    ['Only what you need', 's.x=2 s.cpu=2 s.ram=2 d.cpu=2 d.ram=8', 'ok', 'Compare the price per month. The same users, the same answers, and a small part of the cost.'],
    ['Cut too deep', 's.x=2 s.cpu=2 s.ram=2 d.cpu=1 d.ram=1', 'd!', 'Too little memory for the database, and it crashes. Leave some room, about a third.'],
    ['Grow only when it is needed', 's.x=2 s.cpu=2 s.ram=2 d.cpu=4 d.ram=16 s.auto=12 u.shape=grow', 'ok', 'Auto scaling pays for the busy hour only during the busy hour.']]],
  'geospatial': ['u:Riders:users:0,0:rps=2000,read=100;t:Drivers:things:0,2:rps=20000;s:Search nearby:server:1,0;p:Position service:server:1,2:x=3;g:Map cells in memory:cache:2,1;d:History:nosql:2,2:p=cas', 'u>s t>p s>g p>g p>d:10', [
    ['Save every position on disk', '-p>d +p>d', 'd>', 'Twenty thousand writes per second, for positions that are old after four seconds. Keep the newest one in memory and save only one of ten.'],
    ['Ten times the drivers', 't.rps=200000', 'p!', 'Positions are the large part of the traffic. Let phones send only when they have really moved.'],
    ['The memory is gone', 'g.off=1', 'ok', 'Positions may be lost: in four seconds each driver sends a new one. Until then no driver is found.']]],

  /* ---- design interviews ---- */
  'design-url-shortener': ['u:Users:users:0,1:rps=8000,read=99;s:Servers:server:1,1:x=2;i:ID service:ids:2,0:p=tick;c:Cache:cache:2,1;d:Links:nosql:2,2:p=mongo;q:Clicks:stream:3,0;w:Count clicks:flow:4,0', 'u>s s>i:w s>c s>d s>q:a q>w', [
    ['A link goes viral', 'u.rps=15000', 'ok', 'Popular links are in the cache, so the database sees little of it.'],
    ['The cache dies while it is viral', 'u.rps=18000 c.off=1', 'd>', 'All redirects now ask the database.'],
    ['Counting stops', 'w.off=1', 'q+', 'Redirects stay fast. The clicks wait and are counted later.']]],
  'design-news-feed': ['u:People:users:0,1:rps=8000,read=95;g:Gateway:gate:1,1;p:Post service:server:2,0;d:Posts:nosql:3,0:p=cas;q:Tell the followers:queue:3,1;w:Fan-out:worker:4,1:x=40;l:Ready feeds:cache:4,2:x=2;f:Feed service:server:2,2', 'u>g g>p:w g>f:r p>d p>q q>w w>l:10000 f>l:r', [
    ['A quiet hour becomes a loud one', 'u.rps=11000 u.read=80 g.cpu=4 g.ram=8', 'l>', 'Each post is copied into 100 feeds. Many more posts mean a hundred times as many writes in memory.'],
    ['The fan-out stops', 'w.off=1', 'q+', 'Reading works, but the feeds get old. After the repair the line is worked off.'],
    ['The feed service dies', 'f.off=1', 'bad', 'People can still post, but nobody can read.']]],
  'design-instagram': ['u:People:users:0,1:rps=12000,read=97;c:CDN for photos:cdn:1,2;a:Feed and post service:server:1,0;r:Prepared feeds:cache:2,0;d:Posts:nosql:2,1:p=cas;s:Photo storage:blob:2,2;q:New photos:queue:3,1;w:Make small sizes:worker:4,1:p=pic,cpu=16,ram=32,x=6', 'u>a:40 u>c:r60 c>s a>r a>d a>q q>w w>s', [
    ['The CDN forgets everything', 'c.hit=0', 's>', 'All photos are read from the storage at once. It refuses what is above its limit.'],
    ['Everybody posts on New Year', 'u.read=80 a.x=2', 'q+', 'Posting still answers at once. The small sizes come some minutes later.'],
    ['Twice the readers', 'u.rps=22000 u.read=98 s.x=2', 'ok', 'The CDN takes nearly all of it.']]],
  'design-chat': ['u:People:users:0,1:rps=30000,read=50;lb:Load balancer:lb:1,1:cpu=8,ram=8;s:Chat servers:ws:2,1:x=3;m:Messages:nosql:3,0:p=cas,x=2;r:Who is where:cache:3,1;q:For people offline:queue:3,2;w:Notifier:worker:4,2:cpu=4,ram=4;p:Push service:push:5,2', 'u>lb lb>s s>m s>r:a s>q:w20 q>w w>p', [
    ['One chat server dies', 's.x=2', 'ok', 'Its people connect again to the others. The messages are safe, because each was saved first.'],
    ['New Year’s Eve', 'u.rps=150000', 's!', 'Everybody writes at midnight. The chat servers are the first to fall.'],
    ['The push service is down', 'p.off=1', 'ok', 'People who are online notice nothing. The others see the message when they open the app.']]],
  'design-video-streaming': ['v:Viewers:users:0,0:rps=40000,read=100;c:Creators:users:0,2:rps=20,read=0;e:CDN:cdn:1,0:hit=97;a:Upload service:server:1,2;o:Video storage:blob:3,0;q:Parts to convert:queue:2,2;w:Converters:worker:3,2:p=run,cpu=16,ram=16,x=2;m:Titles and links:sql:2,1', 'v>e e>o c>a a>m a>q q>w w>o', [
    ['A hit show: ten times the viewers', 'v.rps=180000 e.hit=99', 'ok', 'A popular show is in the CDN near everybody. The storage hardly notices.'],
    ['Many rare videos', 'v.rps=100000 e.hit=85', 'o>', 'Rare videos are not in the CDN, so the storage must give them out. It needs more folders.'],
    ['Three times the uploads', 'c.rps=60', 'q+', 'Converting video is heavy work. New videos appear later, and watching is not touched.']]],
  'design-video-calls': ['u:People in calls:users:0,1:rps=50000,read=50;n:Start a call:users:0,0:rps=300,read=50;s:Signalling:ws:1,0;r:Who is in which call:cache:2,0;m:Media servers:media:1,1:x=2;w:Recordings:queue:2,1;c:Converter:worker:3,1:cpu=8,ram=8,x=4;b:Recorded calls:blob:4,1', 'u>m n>s s>r:a m>w:w5 w>c c>b', [
    ['Signalling is down', 's.off=1', 'ok', 'Calls that run go on: video does not pass through this box. Only new calls cannot start.'],
    ['One media server for everybody', 'm.x=1 u.rps=130000', 'm!', 'Each picture must be passed on to all others in the call. That is much traffic.'],
    ['More media servers', 'm.x=4 u.rps=130000', 'ok', 'Each call lives on one server, so more servers simply carry more calls.']]],
  'design-ride-hailing': ['r:Riders:users:0,0:rps=1500,read=70;d:Drivers:things:0,2:rps=25000;s:Ride service:server:1,0;t:Rides:sql:2,0;m:Matching:server:2,1;l:Position service:server:1,2:x=4;g:Newest positions:cache:3,1;p:Push service:push:3,0', 'r>s s>t s>m:w d>l l>g m>g m>p', [
    ['Saturday night', 'r.rps=6000 d.rps=80000', 'l>', 'The positions of the drivers are the big load, not the riders.'],
    ['Saturday night, send every eight seconds', 'r.rps=4000 d.rps=30000', 'ok', 'Half as many positions, and the map is still good enough.'],
    ['Matching is down', 'm.off=1', 'bad', 'People can look at old rides, but nobody gets a car.']]],
  'design-yelp': ['u:Hungry users:users:0,1:rps=3000,read=99;g:Gateway:gate:1,1;s:Search service:server:2,0;i:Search index:search:3,0:x=2;p:Place service:server:2,2;c:Pages in memory:cache:3,1;d:Places and reviews:sql:3,2;e:Change reader:cdc:4,2;q:Changes:queue:5,1;w:Index writer:worker:4,1', 'u>g g>s:r60 g>p:40 s>i p>c p>d d>e e>q q>w w>i', [
    ['Friday evening', 'u.rps=9000 i.x=2', 'i!', 'Everybody searches at the same time. The index is the slowest part.'],
    ['Friday evening, with a larger index', 'u.rps=9000 i.x=4', 'ok', 'Four machines share the searches.'],
    ['The writer of the index stops', 'w.off=1', 'q+', 'New reviews can be read on the page, but the search finds them later.']]],
  'design-maps': ['u:People with a route:users:0,0:rps=3000,read=100;m:People looking at the map:users:0,1:rps=30000,read=100;d:Phones on the road:things:0,2:rps=40000;r:Route service:server:1,0:work=normal,x=2;g:Roads with travel times:cache:3,0;c:CDN with map pictures:cdn:1,1:hit=95;b:Map pictures:blob:2,1;l:Collectors:server:1,2:x=5;q:Positions:stream:2,2;f:Speed per road:flow:3,2', 'u>r r>g:a m>c c>b d>l l>q q>f f>g', [
    ['A holiday starts', 'd.rps=90000 l.x=11', 'q+', 'The speeds are calculated too late, so the map shows yesterday’s jam. The routes themselves still work.'],
    ['Twice as many ask for a route', 'u.rps=9000', 'r>', 'Finding a route is real work, so this service is full early.'],
    ['Twice the machines for speeds', 'd.rps=90000 l.x=11 f.x=2', 'ok', 'Roads can be split between machines by their area.']]],
  'design-tinder': ['u:People:users:0,1:rps=6000,read=30;g:Gateway:gate:1,1;s:Stack service:server:2,0;i:People nearby:search:3,0:x=4;w:Swipe service:server:2,2;r:Pairs:cache:3,2;q:Swipes to save:queue:3,1;v:Saver:worker:4,1:cpu=8,ram=8;d:All swipes:nosql:5,1:p=cas;p:Push service:push:3,3', 'u>g g>s:r g>w:w s>i:50 w>r w>q q>v v>d w>p:1', [
    ['Sunday evening', 'u.rps=11000 u.read=20', 'q+', 'Swipes come faster than they are saved. The match itself is found in memory, so nobody has to wait.'],
    ['The pairs are gone', 'r.off=1', 'ok', 'Swiping works, but no match is found. All swipes are saved, so the pairs can be built again.'],
    ['Search nearby is down', 'i.off=1', 'bad', 'No new cards. Hand out more cards at once, so that short problems stay hidden.']]],
  'design-ticket-booking': ['u:Fans:users:0,1:rps=5000,read=80;l:Waiting room:limit:1,1:max=9000;s:Booking service:server:2,1;c:Seat map:cache:3,0;d:Seats:sql:3,1;q:Paid orders:queue:3,2;w:Send tickets:worker:4,2:p=mail;p:Payment:pay:4,0', 'u>l l>s s>c s>d s>p:w4 s>q:w4 q>w', [
    ['The sale opens: 200,000 per second', 'u.rps=200000', 'l>', 'Most people get “please wait”. That is on purpose, because the shop behind it stays alive and sells.'],
    ['The sale opens without a waiting room', 'u.rps=200000 -u>l +u>s', 's!', 'Everything breaks in the first second, and nobody gets a ticket.'],
    ['The payment provider is down', 'p.off=1', 's<', 'Seats stay reserved for ten minutes. Then they are free again for others.']]],
  'design-hotel-booking': ['u:Guests:users:0,1:rps=3000,read=98;g:Gateway:gate:1,1;s:Search:server:2,0;i:Search index:search:3,0:x=3;b:Booking:server:2,2;d:Rooms per night:sql:3,2;p:Payment:pay:3,3;q:Changed rooms:queue:4,1;w:Index writer:worker:4,0', 'u>g g>s:r g>b:w s>i b>d b>p b>q q>w w>i', [
    ['Holiday season', 'u.rps=9000', 'i>', 'Hundreds of people search for each one that books.'],
    ['Holiday season, more search machines', 'u.rps=9000 i.x=7 u.read=99', 'ok', 'Searching and booking are separate, so you make only one of them larger.'],
    ['The index falls behind', 'w.off=1', 'q+', 'Search may show a room that is just gone. The booking step checks again, so nothing is sold twice.']]],
  'design-online-judge': ['u:Coders:users:0,1:rps=2000,read=99;s:API:server:1,1;d:Results:sql:2,0;q:Submissions:queue:2,1;w:Closed boxes:worker:3,1:p=run,cpu=8,ram=16,x=4;t:Tests:blob:4,1', 'u>s s>d s>q q>w w>t w>d', [
    ['A contest ends', 'u.read=90', 'q+', 'Everybody sends in the last minutes. Running code is slow, so the line grows. The page itself still works.'],
    ['More boxes for the contest', 'u.read=95 w.x=16', 'ok', 'Sixteen machines run 128 programs at the same time.'],
    ['Run the code inside the API', '-s>q +s>w u.read=90', 'w!', 'Without a queue the machines get everything at once, and the whole site fails with them.']]],
  'design-job-scheduler': ['u:People with jobs:users:0,0:rps=1000,read=60;a:API:server:1,0;d:Runs by time:sql:2,1;t:Every second:timer:0,2:rps=1500;w:Watcher:server:1,2;q:Due jobs:queue:2,2;r:Workers:worker:3,2;l:Results:nosql:4,2:p=cas', 'u>a a>d t>w w>d:r w>q q>r r>l', [
    ['Midnight: everything is due at once', 't.rps=600 t.shape=spike', 'ok', 'Very many jobs are set to 00:00. They wait some seconds in the queue, and none is lost.'],
    ['The workers die', 'r.off=1', 'q+', 'The jobs stay in the queue. A worker that crashed in the middle gives its job back after a time limit.'],
    ['The watcher dies', 'w.off=1', 'bad', 'Nobody looks at the clock. Run two watchers, and let a lock decide which one works.']]],
  'design-notification': ['o:Other services:things:0,1:rps=1500;n:Notifier:server:1,1;p:What people want:sql:2,0;c:Same in memory:cache:2,1;q1:Push queue:queue:3,0;q2:Mail queue:queue:3,2;w1:Push sender:worker:4,0:cpu=4;w2:Mail sender:worker:4,2:p=mail,x=2;a:Phones:push:5,0;m:Mailboxes:mail:5,2', 'o>n n>p:r n>c:r n>q1:70 n>q2:20 q1>w1 q2>w2 w1>a w2>m', [
    ['The mail provider is slow', 'w2.x=1', 'q2+', 'Mails wait in their own queue. Push messages are not held up.'],
    ['A message to everybody', 'o.rps=8000 p.cpu=4 p.ram=16', 'q1+', 'The queues take it in seconds and send it over some minutes.'],
    ['Only one queue for all', '-n>q2 -n>q1 +n>q1:90 +q1>w2 w1.off=1', 'q1+', 'If one way is slow, everything waits behind it. That is why each way has its own line.']]],
  'design-ad-clicks': ['u:Clicks:things:0,1:rps=20000;c:Click service:server:1,1:x=3;k:Stream:stream:2,1;f:Counting job:flow:3,0;o:Counts per minute:ware:4,0;s:Raw clicks:blob:3,2;n:Nightly check:worker:4,2:x=2', 'u>c c>k k>f f>o:10 k>s:5 s>n n>o:10', [
    ['A big sports event', 'u.rps=90000 c.x=12', 'k+', 'The counting job falls behind. No click is lost: the stream keeps them.'],
    ['Counting with two machines', 'u.rps=90000 c.x=12 f.x=2', 'ok', 'The stream is split by advert, so two machines can share the work.'],
    ['The counting job crashes', 'f.off=1', 'k+', 'It remembers its place in the stream and goes on from there. The raw files are the safety net.']]],
  'design-web-crawler': ['t:Addresses:timer:0,1:rps=400;s:Start:server:1,1;f:To visit:queue:2,1;w:Fetchers:worker:3,1:p=mail,x=3;b:Seen before?:cache:3,2;i:Websites:ext:4,0;o:Pages:blob:4,2;q:To read:queue:4,1;p:Parsers:worker:5,1:p=mail,x=3', 't>s s>f f>w w>b w>i w>o w>q q>p', [
    ['More addresses than fetchers', 't.rps=1500', 'f+', 'The web is always larger than your crawler. So visit the important pages first.'],
    ['Many more fetchers', 't.rps=1500 w.x=10 p.x=10', 'i>', 'Now you ask faster than the websites allow. A polite crawler waits between two visits to the same site.'],
    ['The parsers stop', 'p.off=1', 'q+', 'Pages are still fetched and saved. They are read later.']]],
  'design-metrics-system': ['s:100,000 servers:things:0,1:rps=40000;c:Collectors:server:1,1:x=5;k:Queue:stream:2,1;t:Time-series store:tsdb:3,0;r:Rule checker:flow:3,2;p:People with charts:users:3,1:rps=40,read=100;g:Charts:server:4,1;a:Phone:push:4,2', 's>c c>k k>t k>r r>a:1 p>g g>t', [
    ['The store is down', 't.off=1', 'k+', 'No charts, but the alarms still work, and the values wait in the queue. Nothing is missing later.'],
    ['Without the queue', '-c>k +c>t t.off=1', 'bad', 'Now the values are lost exactly while something is wrong.'],
    ['Three times the servers', 's.rps=120000 c.x=15', 'k+', 'The store writes at its limit and falls behind.']]],
  'design-autocomplete': ['u:People typing:users:0,1:rps=50000,read=100;c:CDN:cdn:1,1:hit=60;s:Suggest servers:server:2,1:x=3;m:Best endings in memory:cache:3,1:hit=95;l:Search log:stream:3,2;b:Builder:flow:4,2;t:New list:blob:5,2', 'u>c c>s s>m:a s>l:r5 l>b b>t', [
    ['The CDN keeps nothing', 'c.hit=0', 's!', 'Short beginnings such as “ca” are the same for everybody. Without the CDN each key press reaches your servers.'],
    ['Wait for a short pause before asking', 'u.rps=20000', 'ok', 'The app asks only after 100 milliseconds without a key. The user sees no difference, and most requests are gone.'],
    ['The builder stops', 'b.off=1', 'l+', 'Suggestions still come. They are only a bit old.']]],
  'design-file-storage': ['u:Devices:users:0,1:rps=5000,read=80;m:Metadata service:server:1,0;d:Versions:sql:2,0;b:Blocks:blob:1,2:x=2;q:Something changed:queue:2,1;w:Notifier:worker:3,1;l:Open lines:ws:4,1', 'u>m:60 u>b:40 m>d m>q q>w w>l', [
    ['Files through your server', '-u>b -u>m +u>m m.work=heavy +m>b', 'm!', 'Large files keep the servers busy. Let the devices talk to the storage directly.'],
    ['Notifying stops', 'w.off=1', 'q+', 'Files are safe. Other devices only see the change later.'],
    ['Metadata is down', 'd.off=1', 'bad', 'The blocks are still there, but nobody knows which file they belong to.']]],
  'design-key-value-store': ['u:Clients:users:0,1:rps=9000,read=70;lb:Any node:lb:1,1;k:Coordinators:server:2,1:x=2;a:Node A:nosql:3,0:p=cas;b:Node B:nosql:3,1:p=cas;c:Node C:nosql:3,2:p=cas', 'u>lb lb>k k>a k>b k>c:w', [
    ['Node C dies', 'c.off=1 -k>c', 'ok', 'Two of three owners answer, and that is enough. A neighbour keeps the values for C until it is back.'],
    ['Every owner must answer', 'c.off=1', 'bad', 'Without a quorum one dead node stops all writes.'],
    ['Three times the traffic', 'u.rps=27000 k.x=4', 'a!', 'Add nodes. With consistent hashing only a small part of the keys moves.']]],
  'design-distributed-cache': ['u:App:users:0,1:rps=60000,read=99;s:Servers:server:1,1:x=8;r:Ring:route:2,1:cpu=4,ram=4;a:Cache 1:cache:3,0;b:Cache 2:cache:3,1;c:Cache 3:cache:3,2;d:Database:sql:4,1:cpu=4,ram=16', 'u>s s>r r>a r>b r>c a>d b>d c>d', [
    ['Cache 2 dies without a copy', 'b.off=1', 'bad', 'A third of the keys is gone. Give each cache a second one that takes over.'],
    ['One hot key', 'u.rps=180000 s.x=25 r.cpu=16 r.ram=16 -r>a +r>a:400 d.cpu=16 d.ram=64', 'a>', 'A star posts, and everybody reads the same key. It lives on one machine only. Keep it in the servers for a second too.'],
    ['All caches start empty', 'a.hit=0 b.hit=0 c.hit=0', 'd!', 'After a restart nothing is in memory, and the database gets everything. Fill the cache before you open the doors.']]],
  'design-payment': ['u:Buyers:users:0,1:rps=400,read=85;s:Payment service:server:1,1:x=2;k:Keys seen before:cache:2,1;d:Payments and ledger:sql:2,0;q:To charge:queue:2,2;w:Charger:worker:3,2:p=mail;p:Provider:pay:4,2;r:Daily check:worker:1,0;t:Each night:timer:0,0:rps=5', 't>r u>s s>k:w s>d s>q q>w w>p r>d', [
    ['Black Friday', 'u.rps=1500', 'p>', 'The provider allows about 100 calls per second. The charger must go slower and let the rest wait.'],
    ['Black Friday, with a slower charger', 'u.rps=1500 w.cpu=1', 'q+', 'Payments wait safely in the queue. Ask the provider for a higher limit before the day.'],
    ['Charge inside the request', '-s>q +s>p p.off=1', 'bad', 'When the provider is down, your shop is down as well.']]],
  'design-stock-exchange': ['t:Traders:users:0,1:rps=9000,read=10;g:Gateways:server:1,1:x=2;s:Sequencer:ids:2,1:p=snow;l:Log on disk:stream:2,0;e:Matching engine:worker:3,0:cpu=16,ram=16;h:Hot copy:worker:3,1:cpu=16,ram=16;m:Live prices:ws:4,0:x=2', 't>g g>s:w g>l l>e l>h e>m', [
    ['The engine crashes', 'e.off=1', 'l+', 'The hot copy has seen every order in the same sequence, so it can take over at once.'],
    ['A crazy day', 't.rps=19000', 'l+', 'Orders wait in the log, still in the right sequence. Real engines handle millions, because everything is in memory and one after another.'],
    ['The sequencer dies', 's.off=1', 'bad', 'Without a number nobody knows which order was first. Trading stops, and that is right.']]],
  'design-collab-editor': ['u:Writers:users:0,1:rps=15000,read=30;s:Document servers:ws:1,1;o:Change log:stream:2,0;p:Save versions:worker:3,0:cpu=16,ram=16;v:Saved versions:blob:4,0:x=4;k:Who is here:cache:2,2', 'u>s s>o s>k:a o>p p>v:5', [
    ['Saving stops', 'p.off=1', 'o+', 'People go on writing. All changes are in the log, and the full version is saved later.'],
    ['A document server dies', 's.off=1', 'bad', 'The writers connect to another server. It reads the last version and the log, and nothing is lost.'],
    ['A whole school writes', 'u.rps=60000', 's!', 'Each key press is a message. Send the changes in small packs, or add servers.'],
    ['Three servers', 'u.rps=24000 s.x=3 p.x=2', 'ok', 'Each document lives on one server, so many documents spread well.']]],
  'design-rag': ['u:Users:users:0,0:rps=8,read=100;s:Server:server:1,0;i:Vector index:vector:2,1;m:Language model:gpu:2,0:x=3;f:New documents:things:0,2:rps=100;l:Loader:server:1,2;q:To prepare:queue:2,2;w:Split and embed:gpu:3,2:p=emb', 'u>s s>i s>m f>l l>q q>w w>i', [
    ['Five times the questions', 'u.rps=40', 'm!', 'The language model is by far the slowest part. One graphics card answers only a few questions per second.'],
    ['Keep common answers', 'u.rps=40 -s>m +s>m:30', 'ok', 'If seven of ten questions can be answered from a cache, three cards are enough again.'],
    ['Preparing stops', 'w.off=1', 'q+', 'Old documents are still found. New ones are missing until the line is worked off.']]],
  'design-ai-chat': ['u:Users:users:0,1:rps=60,read=80;g:Gateway:gate:1,1;c:Chat service:server:2,1;h:Chats:nosql:3,0:p=cas;q:Waiting for a GPU:queue:3,1;m:GPU servers:gpu:4,1:x=4;k:Open answers:cache:5,1', 'u>g g>c c>h c>q q>m m>k', [
    ['Everybody asks at the same time', 'u.rps=300', 'q+', 'The chat service is bored, and the graphics cards cannot follow. People wait for the first word.'],
    ['More cards', 'u.rps=300 m.x=14', 'ok', 'Fourteen cards keep up. Look at the price: almost all of the money goes there.'],
    ['Without a queue', 'u.rps=300 -c>q +c>m:w', 'm!', 'The cards get more than they can do, and nobody gets a full answer.']]],
  'design-leaderboard': ['u:Players:users:0,1:rps=9000,read=80;s:Score service:server:1,1;r:Sorted set:cache:2,0;d:All results:sql:2,2;l:Changes:stream:3,0;p:Live page:ws:4,0', 'u>s s>r:a s>d:w s>l l>p', [
    ['Rank with SQL', '-s>r -s>d +s>d:a300', 'd!', 'To find a rank the database must count all better players. The sorted set in memory does it in a few steps.'],
    ['The memory is lost', 'r.off=1', 'ok', 'Results are still saved, only the list is empty. It can be built again from the database.'],
    ['The final of the season', 'u.rps=30000 s.x=4', 'd>', 'Memory is fine, but saving each result is too much. Put a queue in front of the database.']]],
  'design-top-k': ['v:Views:things:0,1:rps=30000;s:Collectors:server:1,1:x=4;k:Views in a stream:stream:2,1;f:Count per machine:flow:3,1;r:Finished list:cache:4,1;u:Readers:users:3,0:rps=5000,read=100;p:List service:server:5,0', 'v>s s>k k>f f>r:1 u>p p>r:a', [
    ['Three times the views', 'v.rps=95000 s.x=12', 'k+', 'One counting machine is not enough. The list is still shown, but it is old.'],
    ['Two machines, then join', 'v.rps=95000 s.x=12 f.x=2', 'ok', 'Each machine counts its own videos and hands over only its best 100.'],
    ['Many more readers', 'u.rps=9000', 'ok', 'All readers get the same small list. That costs almost nothing.']]]
};

/* ---------- challenges: a design that is not good enough, and a goal ----------
   g: what must hold (see judge() in labkit.js). s: one solution, only for the test. */
const CHALLENGES = [
  { id: 'first', t: 'The first 25,000', lv: 0, d: 'Your app is in the news. 25,000 requests per second are coming, and you have one small server.', h: ['One server with 2 CPUs and 2 GB does about 10,000 simple requests per second.', 'Raise the number of copies of the server. Then look at the database: how many reads really have to go there?', 'A cache that knows 90% of the answers takes nine of ten reads away from the database.'],
    n: 'u:Users:users:0,1:rps=5000;s:Server:server:1,1;d:Database:sql:2,1', w: 'u>s s>d', g: { rps: 25000, need: [['sql|nosql', 'New data is saved in a database']], cost: 900 }, s: ['s.x=4 d.cpu=4 d.ram=16', 'c:Cache:cache:2,0', 's>c'] },
  { id: 'cheap', t: 'Half the price', lv: 0, d: 'This design works, but it costs far too much. Keep 8,000 requests per second and pay at most $450 a month.', h: ['Look at the load of each box. Which ones are nearly asleep?', 'The servers and the database are many times larger than they must be. The cache is useful.', 'Memory matters for the database: give it about 4 GB for each CPU.'],
    n: 'u:Users:users:0,1:rps=8000;lb:Load balancer:lb:1,1;s:Servers:server:2,1:x=10,cpu=8,ram=16;c:Cache:cache:3,0:cpu=8,ram=64;d:Database:sql:3,2:cpu=32,ram=128', w: 'u>lb lb>s s>c s>d', g: { rps: 8000, need: [['sql|nosql', 'New data is saved in a database']], cost: 450 }, s: ['s.x=2 s.cpu=1 s.ram=1 c.cpu=1 c.ram=2 d.cpu=2 d.ram=8'] },
  { id: 'alone', t: 'No box may be alone', lv: 1, d: 'One server and one database: if either breaks, everything is gone. Build it so that any single server or database may fail.', h: ['With two copies of the server the load is still carried when one is missing.', 'A read copy can take over from the main database. Connect the main database to the copy, and the servers to both.', 'Remember the busiest moment: with one copy missing, the others must carry everything.'],
    n: 'u:Users:users:0,1:rps=6000;lb:Load balancer:lb:1,1;s:Server:server:2,1;d:Main database:sql:3,1', w: 'u>lb lb>s s>d', g: { rps: 6000, lose: [['server', 'It survives the loss of any server'], ['sql', 'It survives the loss of the main database']], cost: 700 }, s: ['s.x=2', 'r:Read copy:copy:3,2', 's>r d>r'] },
  { id: 'spike', t: 'The ticket sale', lv: 1, d: 'For ten seconds the traffic is ten times higher: 30,000 instead of 3,000, and half of it are orders. Nothing may be lost.', h: ['The database can do 4,000 writes per second. In the rush there are 15,000.', 'Orders do not have to be in the database at once. They only have to be safe.', 'Put a queue between the servers and the database, with a worker that writes at a calm speed. The servers need enough copies for the rush. On average there are about 5,000 orders per second, so the worker and the database must do more than that.'],
    n: 'u:Buyers:users:0,1:rps=3000,read=50,shape=spike;lb:Load balancer:lb:1,1;s:Servers:server:2,1;c:Cache:cache:3,0;d:Orders:sql:3,1:cpu=4,ram=16', w: 'u>lb lb>s s>c s>d', g: { rps: 3000, read: 50, shape: 'spike', need: [['sql|nosql', 'Orders reach a database'], ['queue|stream', 'Orders wait in a queue']], delay: 60 }, s: ['s.x=5 d.cpu=16 d.ram=64', 'q:Queue:queue:3,2;w:Saver:worker:4,2:cpu=8,ram=8', 's>q q>w w>d -s>d s>d:r'] },
  { id: 'attack', t: 'Under attack', lv: 1, d: '300,000 useless requests per second hit your shop. Your 4,000 real customers per second should not notice.', h: ['Larger servers are the wrong answer here: attackers are cheaper than servers.', 'Stop the flood before it reaches the servers.', 'A shield lets about 2% of the attack through. A rate limiter behind it removes most of the rest.'],
    n: 'u:Customers:users:0,0:rps=4000;b:Attackers:bots:0,2:rps=300000;s:Shop:server:2,1;d:Database:sql:3,1', w: 'u>s b>s s>d', g: { rps: 4000, bots: 300000, need: [['sql|nosql', 'New data is saved in a database']] }, s: ['', 'e:Attack shield:shield:1,1;l:Limiter:limit:2,2', '-u>s -b>s u>e b>e e>l l>s'] },
  { id: 'fast', t: 'Under 40 milliseconds', lv: 1, d: 'Readers all over the world open photos. Every request travels to your storage. Make it fast: under 40 ms on average, for 40,000 per second.', h: ['Which box is slow, and which one is full?', 'The same photos are opened again and again. They do not have to travel around the world each time.', 'Put a CDN in front, and connect it to the server.'],
    n: 'u:Readers:users:0,1:rps=4000,read=100;s:Servers:server:2,1;b:Photos:blob:3,1', w: 'u>s s>b', g: { rps: 40000, read: 100, lat: 40, need: [['blob', 'The photos lie in object storage']] }, s: ['', 'c:CDN:cdn:1,1', '-u>s u>c c>s'] },
  { id: 'writes', t: 'Too many writes', lv: 2, d: 'A game saves every move: 30,000 requests per second, and 80% of them write. One SQL database cannot do that.', h: ['Read copies and caches help with reads. Here most requests write.', 'Either split the data over several databases, or choose one that is made for writes.', 'Cassandra does about 4,000 writes per second for each CPU, and you can add machines. Or use a shard router with many SQL databases.'],
    n: 'u:Players:users:0,1:rps=3000,read=20;s:Servers:server:1,1;d:Moves:sql:2,1', w: 'u>s s>d', g: { rps: 30000, read: 20, need: [['sql|nosql', 'Moves are saved in a database']], cost: 3000 }, s: ['s.x=4', 'k:Moves:nosql:2,2:p=cas,x=3', '-s>d s>k'] },
  { id: 'pictures', t: 'Slow pictures', lv: 2, d: 'Each upload makes small pictures inside the server. At 2,000 requests per second it breaks. Answer in under 60 ms, and let no job wait longer than ten seconds.', h: ['Work on pictures takes 0.2 seconds of a CPU. A request that waits for it cannot be fast.', 'Take the upload, put a note into a queue, and answer at once.', 'Per second there are 100 uploads, and one CPU does 5 of them. How many CPUs do the workers need?'],
    n: 'u:People:users:0,1:rps=500,read=95;s:Server:server:1,1;d:Posts:sql:2,0;w:Make pictures:worker:2,2:p=pic;b:Photos:blob:3,2', w: 'u>s s>d s>w:w w>b', g: { rps: 2000, read: 95, lat: 60, delay: 10, job: 'pic', need: [['worker', 'The pictures are still made'], ['queue|stream', 'Jobs wait in a queue']], cost: 1500 }, s: ['w.x=3 w.cpu=8 w.ram=8', 'q:Jobs:queue:2,1', '-s>w s>q q>w'] },
  { id: 'region', t: 'A whole city goes dark', lv: 2, d: 'All of your servers stand in one place. Build a second place, so that 8,000 requests per second survive the loss of any server and of the main database.', h: ['You need something that sends people to the place that still works.', 'DNS can do that. Put servers in two places, each strong enough for everybody.', 'The second place needs a read copy that can take over. Connect the servers of both places to both databases.'],
    n: 'u:Users:users:0,1:rps=8000;n:DNS:dns:1,1;a:Servers in Mumbai:server:2,0;d:Database in Mumbai:sql:3,0', w: 'u>n n>a a>d', g: { rps: 8000, need: [['dns', 'DNS decides where people go']], lose: [['server', 'It survives the loss of either place'], ['sql', 'It survives the loss of the main database']] }, s: ['d.cpu=4 d.ram=16', 'b:Servers in London:server:2,2;r:Copy in London:copy:3,2:cpu=4,ram=16', 'n>b b>d b>r a>r d>r'] },
  { id: 'hundred', t: 'One hundred thousand', lv: 2, d: 'The large one. 100,000 requests per second, 95% reading, answered in under 50 ms, for at most $4,000 a month. Any server may fail.', h: ['Start with the numbers: 100,000 divided by 10,000 per server, and one to spare.', 'Of 95,000 reads a cache with 90% leaves 9,500. The 5,000 writes always reach the database.', 'One Redis does about 100,000 per second, so two copies are safer. PostgreSQL needs about 8 CPUs for 5,000 writes and 9,500 reads.'],
    n: 'u:Users:users:0,1:rps=5000,read=95;lb:Load balancer:lb:1,1;s:Servers:server:2,1;d:Database:sql:3,1', w: 'u>lb lb>s s>d', g: { rps: 100000, read: 95, lat: 50, need: [['sql|nosql', 'New data is saved in a database']], lose: [['server', 'It survives the loss of any server']], cost: 4000 }, s: ['lb.cpu=4 lb.ram=4 s.x=13 d.cpu=8 d.ram=32', 'c:Cache:cache:3,0:x=2', 's>c'] }
];
if (typeof module !== 'undefined') module.exports = { LABS, CHALLENGES };
