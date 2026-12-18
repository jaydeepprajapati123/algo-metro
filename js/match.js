/* ---------- "Which one fits?" ----------
   DSA: problem:the pattern that fits best:patterns that would also work, so they are never offered as a wrong answer */
const MATCH = `two-sum:hashing:two-pointers,binary-search
longest-consecutive-sequence:hashing:union-find
group-anagrams:hashing:
contains-duplicate:hashing:two-pointers,binary-search
subarray-sum-equals-k:prefix-sum:hashing,sliding-window,two-pointers
range-sum-query-immutable:prefix-sum:sliding-window
car-pooling:prefix-sum:intervals,heap-priority-queue
contiguous-array:prefix-sum:sliding-window,hashing,two-pointers
two-sum-ii-input-array-is-sorted:two-pointers:binary-search,hashing
3sum:two-pointers:hashing,backtracking,binary-search
container-with-most-water:two-pointers:monotonic-stack,sliding-window
best-window-of-k:sliding-window:two-pointers,prefix-sum
longest-substring-without-repeating-characters:sliding-window:two-pointers,hashing
minimum-size-subarray-sum:sliding-window:two-pointers,prefix-sum,binary-search
minimum-window-substring:sliding-window:two-pointers,hashing
permutation-in-string:sliding-window:two-pointers,hashing,backtracking
koko-eating-bananas:binary-search:
search-in-rotated-sorted-array:binary-search:two-pointers
find-first-and-last-position-of-element-in-sorted-array:binary-search:two-pointers
valid-parentheses:stack:monotonic-stack
decode-string:stack:monotonic-stack,dfs
evaluate-reverse-polish-notation:stack:monotonic-stack
simplify-path:stack:monotonic-stack
daily-temperatures:monotonic-stack:stack,heap-priority-queue,dp-intro
next-greater-element-i:monotonic-stack:stack,hashing
online-stock-span:monotonic-stack:stack
largest-rectangle-in-histogram:monotonic-stack:stack,two-pointers
kth-largest-element-in-a-stream:heap-priority-queue:binary-search
k-closest-points-to-origin:heap-priority-queue:binary-search
find-median-from-data-stream:heap-priority-queue:binary-search
last-stone-weight:heap-priority-queue:binary-search
merge-intervals:intervals:monotonic-stack,stack
insert-interval:intervals:binary-search
non-overlapping-intervals:intervals:dp-intro
meeting-rooms:intervals:
rotting-oranges:bfs:dfs,dijkstra
open-the-lock:bfs:dfs,dijkstra
word-ladder:bfs:dfs,dijkstra
shortest-path-in-binary-matrix:bfs:dfs,dijkstra
max-area-of-island:dfs:bfs,union-find
pacific-atlantic-water-flow:dfs:bfs,union-find
surrounded-regions:dfs:bfs,union-find
all-paths-from-source-to-target:dfs:backtracking,bfs,topological-sort
network-delay-time:dijkstra:bfs,dfs
path-with-minimum-effort:dijkstra:bfs,dfs,binary-search,union-find
path-with-maximum-probability:dijkstra:bfs,dfs
course-schedule-ii:topological-sort:dfs,bfs
parallel-courses:topological-sort:dfs,bfs,dp-intro
alien-dictionary:topological-sort:dfs,bfs,trie
accounts-merge:union-find:dfs,bfs,hashing
redundant-connection:union-find:dfs,bfs
number-of-connected-components-in-an-undirected-graph:union-find:dfs,bfs
number-of-provinces:union-find:dfs,bfs
is-graph-bipartite:bipartite-graph:dfs,bfs,union-find
possible-bipartition:bipartite-graph:dfs,bfs,union-find
replace-words:trie:hashing
design-add-and-search-words-data-structure:trie:hashing,dfs,backtracking
subsets:backtracking:dfs,dp-intro
permutations:backtracking:dfs
combination-sum:backtracking:dfs,dp-intro
letter-combinations-of-a-phone-number:backtracking:dfs,bfs
palindrome-partitioning:backtracking:dfs,dp-intro
climbing-stairs:dp-intro:backtracking,dfs
house-robber:dp-intro:backtracking,dfs
decode-ways:dp-intro:backtracking,dfs
word-break:dp-intro:backtracking,dfs,trie,hashing,bfs
longest-common-subsequence:lcs:dp-intro,two-pointers
delete-operation-for-two-strings:lcs:dp-intro,two-pointers
uncrossed-lines:lcs:dp-intro,two-pointers`.split('\n').map(l => { const [s, a, o] = l.split(':'); return [s, a, o ? o.split(',') : []]; });
/* System design: topics of one group can solve similar troubles, so wrong answers come only from the other groups */
const GROUPS = ['load-balancing traffic-spikes caching cdn cache-eviction connection-pooling async-requests message-queues ddos-protection rate-limiting circuit-breaker',
  'sharding consistent-hashing sql-vs-nosql normalization indexing search-index geospatial time-series-db data-lake-warehouse blob-storage',
  'transactions-acid isolation-levels distributed-locks idempotency distributed-transactions',
  'replication consistency-models multi-region change-data-capture event-streaming realtime logical-clocks quorum',
  'unique-ids bloom-filter approximate-counting', 'proxies-gateway service-discovery gossip'].map(x => x.split(' '));
/* topics whose daily problem is also a question here */
const SDTASKS = 'load-balancing proxies-gateway service-discovery cdn ddos-protection traffic-spikes multi-region async-requests sql-vs-nosql normalization indexing connection-pooling transactions-acid isolation-levels replication change-data-capture cache-eviction blob-storage data-lake-warehouse search-index consistency-models consistent-hashing distributed-transactions idempotency distributed-locks gossip unique-ids logical-clocks bloom-filter approximate-counting'.split(' ');
if (typeof module !== 'undefined') module.exports = { MATCH, GROUPS, SDTASKS };
