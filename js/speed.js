/* ---------- large inputs: is a correct solution also fast enough? Loaded after the first full pass ----------
   slug: [function, size for JavaScript, size for the Python engine, what is counted, n => arguments]
   The function may have a wrapper in front: "run:" changes its list in place, "rows:" sorts the result.
   The inputs are chosen so that the slow way cannot stop early. */
window.SPEED = (() => {
  const B = 200000, P = 8000;
  const up = (n, a = 0) => Array.from({ length: n }, (_, i) => a + i), down = n => up(n).map(i => n - i), all = (n, v) => Array(n).fill(v);
  const rnd = (n, lo, hi) => { let s = 12345; return up(n).map(() => lo + (s = (s * 1103515245 % 2147483648 + 12345) % 2147483648) % 10007 * 7919 % (hi - lo + 1)); };
  const mix = a => { let s = 99; for (let i = a.length - 1; i > 0; i--) { s = (s * 48271) % 2147483647; const j = s % (i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const word = (n, k) => rnd(n, 0, k - 1).map(x => 'abcdefghij'[x]).join(''), box = (n, f) => up(n).map(r => up(n).map(c => f(r, c)));
  return {
    'contains-duplicate': ['contains_duplicate', B, P, 'numbers', n => [up(n)]],
    'two-sum': ['two_sum', B, P, 'numbers', n => [up(n), 2 * n - 3]],
    'best-time-to-buy-and-sell-stock': ['max_profit', B, P, 'prices', n => [rnd(n, 1, 9000)]],
    'majority-element': ['majority_element', B, P, 'numbers', n => [[...up(n / 2 - 1, 10), ...all(n / 2 + 1, 7)]]],
    'first-missing-positive': ['first_missing_positive', B, P, 'numbers', n => [mix(up(n, 1))]],
    'palindromic-substrings': ['count_substrings', 6000, 1000, 'letters', n => ['a'.repeat(n)]],
    'fibonacci-number': ['fib', 70, 60, '', n => [n]],
    'count-primes': ['count_primes', 2000000, 60000, '', n => [n]],
    'single-number': ['single_number', B, P, 'numbers', n => [[...up(n / 2), ...up(n / 2), n]]],
    'missing-number': ['missing_number', B, P, 'numbers', n => [[...up(n - 1), n]]],
    'longest-consecutive-sequence': ['longest_consecutive', B, P, 'numbers', n => [mix(up(n))]],
    'subarray-sum-equals-k': ['subarray_sum', B, P, 'numbers', n => [all(n, 1), n / 2]],
    'two-sum-ii-input-array-is-sorted': ['two_sum', B, P, 'numbers', n => [up(n), 2 * n - 3]],
    '3sum': ['rows:three_sum', 4000, 500, 'numbers', n => [up(n, 1).map(x => x % 2 ? x : -3 * x - n * 9)]],
    'container-with-most-water': ['max_area', B, P, 'heights', n => [rnd(n, 1, 9000)]],
    'trapping-rain-water': ['trap', B, P, 'heights', n => [rnd(n, 0, 9000)]],
    'longest-repeating-character-replacement': ['character_replacement', B, P, 'letters', n => ['A'.repeat(n), 1]],
    'permutation-in-string': ['check_inclusion', B, P, 'letters', n => ['a'.repeat(n / 2 - 1) + 'b', 'a'.repeat(n)]],
    'minimum-size-subarray-sum': ['min_length', B, P, 'numbers', n => [n, all(n, 1)]],
    'minimum-window-substring': ['min_window', B, P, 'letters', n => ['a'.repeat(n) + 'b', 'ab']],
    'sliding-window-maximum': ['max_sliding_window', B, P, 'numbers', n => [rnd(n, 1, 9000), n / 2]],
    'product-of-array-except-self': ['product_except_self', B, P, 'numbers', n => [[...all(n - 1, 1), 2]]],
    'contiguous-array': ['find_max_length', B, P, 'numbers', n => [[...all(n - 1, 0), 1]]],
    'koko-eating-bananas': ['min_eating_speed', 1000, 100, 'piles of up to 1,000,000,000 bananas', n => [all(n, 1000000000), n]],
    'maximum-subarray': ['max_subarray', B, P, 'numbers', n => [rnd(n, -100, 100)]],
    'maximum-product-subarray': ['max_product', B, P, 'numbers', n => [up(n).map(i => i % 3 ? 1 : -1)]],
    'maximum-sum-circular-subarray': ['max_circular', B, P, 'numbers', n => [rnd(n, -100, 100)]],
    'meeting-rooms': ['can_attend', B, P, 'meetings', n => [mix(up(n).map(i => [2 * i, 2 * i + 1]))]],
    'merge-intervals': ['merge', B, P, 'intervals', n => [mix(up(n).map(i => [3 * i, 3 * i + 1]))]],
    'non-overlapping-intervals': ['erase_overlap', B, P, 'intervals', n => [mix(up(n).map(i => [i, i + 1]))]],
    'meeting-rooms-ii': ['min_rooms', B, P, 'meetings', n => [up(n).map(i => [i, i + n])]],
    'minimum-interval-to-include-each-query': ['min_interval', B, P, 'intervals and questions', n => [mix(up(n).map(i => [i, i + 5])), up(n)]],
    'jump-game': ['can_jump', B, P, 'fields', n => [up(n).map(i => Math.max(0, n - 2 - i))]],
    'jump-game-ii': ['jump', B, P, 'fields', n => [up(n).map(i => Math.max(1, n - 2 - i))]],
    'gas-station': ['can_complete', B, P, 'stations', n => [all(n, 1), [...all(n - 1, 1), 2]]],
    'candy': ['candy', B, P, 'children', n => [down(n)]],
    'find-the-duplicate-number': ['find_duplicate', B, P, 'numbers', n => [[...up(n - 1, 1), n - 1]]],
    'next-greater-element-i': ['next_greater', B, P, 'numbers', n => [down(n), down(n)]],
    'daily-temperatures': ['daily_temperatures', B, P, 'days', n => [down(n)]],
    'sum-of-subarray-minimums': ['sum_min', B, P, 'numbers', n => [up(n, 1)]],
    'largest-rectangle-in-histogram': ['largest_rectangle', B, P, 'bars', n => [up(n, 1)]],
    'sort-an-array': ['sort_array', B, P, 'numbers', n => [mix(up(n))]],
    'count-of-smaller-numbers-after-self': ['count_smaller', B, P, 'numbers', n => [mix(up(n))]],
    'reverse-pairs': ['reverse_pairs', B, P, 'numbers', n => [mix(up(n))]],
    'kth-largest-element-in-an-array': ['find_kth_largest', B, P, 'numbers', n => [mix(up(n)), n / 2]],
    'h-index': ['h_index', B, P, 'papers', n => [all(n, n)]],
    'last-stone-weight': ['last_stone', B, 4000, 'stones', n => [rnd(n, 1, 1000)]],
    'minimum-cost-to-connect-sticks': ['connect_sticks', B, 4000, 'sticks', n => [rnd(n, 1, 1000)]],
    'count-of-range-sum': ['count_range_sum', B, P, 'numbers', n => [rnd(n, -5, 5), 10, 20]],
    'climbing-stairs': ['climb_stairs', 70, 60, 'stairs', n => [n]],
    'min-cost-climbing-stairs': ['min_cost_stairs', 300, 300, 'stairs', n => [rnd(n, 1, 99)]],
    'house-robber': ['rob', 300, 300, 'houses', n => [rnd(n, 1, 99)]],
    'house-robber-ii': ['rob', 300, 300, 'houses', n => [rnd(n, 1, 99)]],
    'decode-ways': ['num_decodings', 70, 60, 'digits', n => ['1'.repeat(n)]],
    'word-break': ['word_break', 150, 150, 'letters', n => ['a'.repeat(n) + 'b', ['a', 'aa', 'aaa']]],
    'unique-paths': ['unique_paths', 20, 20, 'rows and columns', n => [n, n]],
    'minimum-path-sum': ['min_path_sum', 20, 20, 'rows and columns', n => [box(n, (r, c) => (r * 7 + c * 5) % 9 + 1)]],
    'unique-paths-ii': ['unique_paths', 20, 20, 'rows and columns', n => [box(n, () => 0)]],
    'triangle': ['minimum_total', 60, 60, 'rows', n => [up(n).map(r => up(r + 1).map(c => (r * 5 + c * 7) % 11 - 3))]],
    'dungeon-game': ['minimum_hp', 20, 20, 'rows and columns', n => [box(n, (r, c) => (r * 7 + c * 5) % 9 - 5)]],
    'partition-equal-subset-sum': ['can_partition', 51, 51, 'numbers', n => [all(n, 2)]],
    'target-sum': ['target_sum', 44, 44, 'numbers', n => [all(n, 1), 0]],
    'last-stone-weight-ii': ['last_stone', 45, 45, 'stones', n => [up(n).map(i => i % 30 * 2 + 2)]],
    'coin-change': ['coin_change', 301, 301, 'as the amount', n => [[2, 4, 6], n]],
    'coin-change-ii': ['change', 400, 400, 'as the amount', n => [n, up(10, 1)]],
    'perfect-squares': ['num_squares', 500, 500, '', n => [n]],
    'combination-sum-iv': ['combination_sum', 50, 50, 'as the sum', n => [[1, 2, 3], n]],
    'minimum-cost-for-tickets': ['min_cost_tickets', 300, 300, 'travel days', n => [up(n, 1), [2, 7, 15]]],
    'longest-common-subsequence': ['lcs', 300, 300, 'letters', n => ['a'.repeat(n), 'b'.repeat(n)]],
    'longest-palindromic-subsequence': ['longest_palindrome_subseq', 300, 300, 'letters', n => [word(n, 10)]],
    'delete-operation-for-two-strings': ['min_distance', 300, 300, 'letters', n => ['a'.repeat(n), 'b'.repeat(n)]],
    'uncrossed-lines': ['max_lines', 300, 300, 'numbers', n => [all(n, 1), all(n, 2)]],
    'distinct-subsequences': ['num_distinct', 44, 44, 'letters', n => ['a'.repeat(n), 'a'.repeat(n / 2)]],
    'edit-distance': ['min_distance', 300, 300, 'letters', n => ['a'.repeat(n), 'b'.repeat(n)]],
    'interleaving-string': ['is_interleave', 150, 150, 'letters', n => ['a'.repeat(n), 'a'.repeat(n), 'a'.repeat(2 * n - 1) + 'b']],
    'regular-expression-matching': ['is_match', 36, 36, 'letters', n => ['a'.repeat(n), 'a*'.repeat(18) + 'b']],
    'wildcard-matching': ['is_match', 200, 200, 'letters', n => ['a'.repeat(n), '*a'.repeat(20) + 'b']],
    'longest-increasing-subsequence': ['length_of_lis', B, P, 'numbers', n => [mix(up(n))]],
    'maximum-length-of-pair-chain': ['find_longest_chain', B, P, 'pairs', n => [mix(up(n).map(i => [i, i + 3]))]],
    'russian-doll-envelopes': ['max_envelopes', B, P, 'envelopes', n => [mix(up(n)).map((x, i) => [i + 1, x + 1])]],
    'burst-balloons': ['max_coins', 40, 40, 'balloons', n => [rnd(n, 1, 9)]],
    'minimum-cost-to-cut-a-stick': ['min_cost_cut', 40, 40, 'cuts', n => [n * 10, up(n, 1).map(i => i * 9)]],
    'palindrome-partitioning-ii': ['min_cut', 300, 300, 'letters', n => [word(n, 2)]],
    'best-window-of-k': ['best_window', B, P, 'numbers', n => [rnd(n, 1, 9000), n / 2]]
  };
})();
/* the call for one problem as text, and a short description of its size */
const speedCall = (s, lang) => {
  const e = window.SPEED[s]; if (!e) return null; const [f, nj, np, unit, make] = e, n = lang === 'py' ? np : nj, [w, g] = f.includes(':') ? f.split(':') : ['', f], name = lang === 'py' ? g : g.replace(/_(\w)/g, (_, c) => c.toUpperCase()), args = make(n).map(a => JSON.stringify(a)).join(', ');
  return { ex: w === 'run' ? `run(${name}, ${args})` : w ? `${w}(${name}(${args}))` : `${name}(${args})`, size: unit.startsWith('as ') ? n.toLocaleString('en-US') + ' ' + unit : unit ? n.toLocaleString('en-US') + ' ' + unit : 'n = ' + n.toLocaleString('en-US') };
};
if (typeof module !== 'undefined') module.exports = { speedCall };
