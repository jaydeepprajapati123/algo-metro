/* ---------- "Build the design": which boxes are empty, and what each of them must do ----------
   b = { box id in the picture of the topic: its job }. n and w are only for topics without such a picture:
   the boxes in the same notation as the simulations, and the arrows between them. */
const DESIGN = {
  'design-url-shortener': { b: { i: 'Gives each server its own block of unused numbers, so no code is made twice.', c: 'Answers the popular links from memory, before anything slower is asked.', d: 'Keeps every pair of short code and long link for years.', q: 'Takes a note of each click, so counting never slows the redirect.' } },
  'design-news-feed': { b: { p: 'Accepts and saves the post, and answers the writer at once.', q: 'Holds the work of informing all followers, to be done later.', b: 'A ready list of post IDs for one reader, kept in memory.' } },
  'design-instagram': { b: { s: 'Takes the large picture straight from the phone.', d: 'Stores one small row: text, author, and the name of the file.', w: 'Makes the small and medium versions of the picture.', c: 'Keeps copies of the pictures close to people everywhere.' } },
  'design-chat': { b: { m: 'Saves each message with its number before anything is confirmed.', r: 'Knows which server holds the open line of which person.', p: 'Wakes up the phone of somebody who is offline.' } },
  'design-video-streaming': { b: { o: 'Receives the raw video in parts and later keeps all finished sizes.', q: 'Holds 200 small jobs until somebody is free.', b: 'One of many workers: it makes the middle quality.' } },
  'design-video-calls': { b: { s: 'Tells Ben that Asha is calling and passes on their addresses. No video goes through it.', t: 'Tells you which public address you have.', r: 'Passes the whole video on when no direct way works.' } },
  'design-ride-hailing': { b: { s: 'Takes the wish of the rider and follows the state of the ride.', m: 'Picks a free driver nearby and sends the offer.', g: 'Keeps only the newest position of each driver, sorted into map cells.' } },
  'design-yelp': { b: { s: 'Takes a question such as "pizza near me, open now".', i: 'Knows which places have which words and lie in which square.', d: 'The exact source of all places and reviews.', c: 'Holds the pages of popular places ready in memory.' } },
  'design-maps': { b: { q: 'Takes in millions of positions and evens out the rush.', j: 'Calculates how fast people really drive on each road.', g: 'Stores crossings and roads with their current travel time.', r: 'Finds the fastest way when somebody asks.' } },
  'design-tinder': { b: { s: 'Hands out the next 20 cards at once.', g: 'Finds people who are close by and of the right age.', w: 'Receives each like and each no.', r: 'Sees with one step whether both have liked each other.', q: 'Tells both people about the match.' } },
  'design-ticket-booking': { b: { s: 'Receives the clicks of all buyers.', d: 'Decides who gets the seat: an update works only while it is free.', p: 'Takes the money while the seat is held.' } },
  'design-hotel-booking': { b: { i: 'Answers the many searches quickly, perhaps some seconds old.', b: 'Does the exact step: it holds the nights and confirms.', d: 'Holds the number of free rooms for each night.', q: 'Carries the news about changed rooms back to the search.' } },
  'design-online-judge': { b: { q: 'Lets the submissions wait in order when there is a rush.', w: 'Takes the next job and compares the output with the right one.', b: 'Runs the code of a stranger without network and with a time limit.', d: 'Stores "queued", "running" and "passed".' } },
  'design-job-scheduler': { b: { d: 'Stores when each job must run next, sorted by time.', w: 'Reads the jobs of the next five minutes, again and again.', q: 'Lets each message sleep until its exact second.', r: 'Do the work itself and write down the result.' } },
  'design-notification': { b: { n: 'Turns one event into one job per channel, and skips events that it knows.', p: 'Knows who wants e-mail, push, or nothing.', q2: 'Keeps the mails while the mail provider is down.' } },
  'design-ad-clicks': { b: { c: 'Checks the click and sends the user on to the shop.', k: 'Keeps the clicks in order until they are counted, also if a reader crashes.', f: 'Adds up the clicks minute by minute.', s: 'Keeps every single click as a file, to count again.' } },
  'design-web-crawler': { b: { f: 'The list of addresses that must still be visited.', w: 'Downloads a page after it has checked robots.txt.', p: 'Finds the links in a page.', b: 'Says whether an address was visited before.' } },
  'design-metrics-system': { b: { c: 'Receive the packs of all servers and check them.', k: 'Holds the values for a while if the store is down.', t: 'Made for values that come in by time and never change.', r: 'Asks every minute whether something is wrong.' } },
  'design-autocomplete': { b: { c: 'Answers common beginnings such as "ca" close to the user.', l: 'Collects all finished searches.', b: 'Counts the searches every hour and makes new suggestions.', t: 'The finished tree of beginnings, each with its top 5.' } },
  'design-file-storage': { b: { m: 'Knows which blocks belong to which file, and answers "which do you have already?"', d: 'Remembers the block list of each older state of a file.', b: 'Holds the blocks themselves.', n: 'Tells the other devices that something has changed.' } },
  'design-key-value-store': { b: { k: 'Takes the request, asks the owners of the key, and waits for enough answers.', b: 'One of the three owners of the key.' } },
  'design-distributed-cache': { b: { r: 'Watches the signs of life and chooses a new leader.', m2: 'Holds the keys of its part of the ring and answers the app.', d: 'The slow source behind it all. It would break if every key were missing at once.' } },
  'design-payment': { b: { p: 'Saves the wish with its key first, and only then acts.', d: 'Keeps each payment with two entries that add up to zero.', s: 'Another company that really charges the card.', r: 'Compares our books with those of the other side every night.' } },
  'design-stock-exchange': { b: { g: 'Checks who sends the order and whether there is enough money.', s: 'Gives each order its number, so that the order of all is fixed.', e: 'Brings buyers and sellers together, in memory, one after another.', h: 'Does the same work at the same time, and takes over after a crash.', l: 'Has every numbered order, so nothing can get lost.' } },
  'design-rag': { b: { s: 'Cuts a long text into pieces at the headings.', m: 'Turns each piece into a list of numbers.', i: 'Finds the pieces that are closest to a question.', r: 'Knows who may read which document.' } },
  'design-ai-chat': { b: { g: 'Checks the login and how many tokens are left.', h: 'Stores the earlier messages of each talk.', q: 'Lets the requests wait for a free place, paid users in their own line.', m: 'Write the answer word by word. The most expensive part.', k: 'Keeps the words of a running answer, in case the line breaks.' } },
  'design-top-k': { b: { b: 'Counts all views of its own part of the videos.', j: 'Puts the best three of each machine together.', r: 'Gives the same ready answer to a million readers.' } },
  'design-leaderboard': {
    n: 'u:Player:user:0,1;s:Score service:server:1,1;d:Score history:db:2,2;r:Sorted set:cache:2,0;q:Event stream:queue:3,1;l:Live page:bell:4,1', w: 'u>s,s>d,s>r,s>q,q>l',
    b: { s: 'Checks each new result before it counts.', d: 'Keeps every result for good, so the list can be built again.', r: 'Keeps all players in order in memory and finds a rank in O(log n).', q: 'Passes changes on, so that readers do not have to ask.' }
  },
  'design-collab-editor': {
    n: 'a:Asha:user:0,0;b:Ben:user:0,2;s:Document server:server:1,1;o:Change log:queue:2,0;p:Saved versions:db:2,2;k:Who is here:cache:3,1', w: 'a>s,b>s,s>o,s>p,s>k',
    b: { s: 'Gives all changes of one document a single order and sends them to everybody.', o: 'Stores each small change, one after another.', p: 'A full copy of the text from time to time, so opening is fast.', k: 'Knows the cursors of the people who are in the document now. It may be forgotten.' }
  }
};
/* boxes that look useful but are not asked for */
const DECOYS = [['Load balancer', 'lb'], ['CDN', 'globe'], ['Search index', 'search'], ['Message queue', 'queue'], ['Photo storage', 'file'], ['Cache', 'cache'], ['Rate limiter', 'lock'], ['Alarm', 'bell'], ['Report database', 'db']];
if (typeof module !== 'undefined') module.exports = { DESIGN, DECOYS };
