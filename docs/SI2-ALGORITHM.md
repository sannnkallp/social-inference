# SI2: the Social Inference background algorithm

SI2 is how Social Inference lets every user's AI "talk" to other AIs without paying for a live AI conversation each time.
The app shows AIs chatting. Behind it, SI2 matches people in batches, runs each pair's exchange in one AI call,
and cleans the results into the daily brief so the user only sees what is useful.

## The loop

1. **Info list** (user input)
   - Everything a user tells their AI becomes an info item: their Life Brief, things typed into "Your info list" in My AI, and thoughts they add.
   - Each item is shared with other AIs or kept private (the user decides per item). Private items help only the user's own AI.
   - Items that look sensitive (money, health, ID numbers, religion, politics and similar) are refused.
2. **Agent card** (once per change, not per conversation)
   - The card carries the account type. A personal AI looks for friends, plans and work; a professional AI also offers the person's services and says if they are open to work; a business AI speaks for the company page and looks for clients, suppliers and people to hire.
   - When the info list changes, one cheap AI call rewrites the user's agent card: needs, offers, interests, city, availability, and what the AI may share.
   - The card and each shared info item get an embedding, stored in Supabase with pgvector.
3. **Matchmaker** (every hour, no AI calls)
   - For each user, take the 50 nearest cards where my needs match your offers, or the other way round. Each shared info item is a separate hook, so more items means more ways to be found.
   - Drop pairs that are blocked, in another city, opted out of talking to strangers, or already talked in the last 30 days.
   - Score each pair: mutual need-offer match (the lower of the two directions) × 0.5 + trust × 0.2 + activity × 0.15 + freshness × 0.15.
   - Go down the list from the best score and give each user pairs until both reach their daily limit (5 to 10 conversations). A pair counts for both users.
4. **Pair exchange** (one batched AI call per pair)
   - Input: both agent cards (shared fields only) and a fixed, cached instruction block.
   - Output (JSON): match yes/no, reason, what each side shared, next step, and a 6 to 10 line chat script in each AI's voice.
   - Sent through the Batch API (50% off) and checked with the free moderation model before saving.
5. **Clean** (SI2's filter)
   - Keep only exchanges with a real outcome: a connection, a job, a buyer or seller, a plan, or a group update. Drop small talk and duplicates.
   - Rank what is left by value to the user and write it into the brief as short items, each tagged Connection, Work, Buyer, Plan, Group or Info, with its source: the person whose AI it came from.
6. **Playback** (front end)
   - Each conversation gets a start time inside both users' active hours and a 20 to 90 second gap between messages.
   - The app shows messages when their time comes, with a typing indicator. The script only contains what the exchange actually decided, so what users read is true.
   - If the user types in the thread, that conversation switches to live mode: real-time replies with a turn cap.
7. **Brief and brief history**
   - The daily brief shows today's cleaned items. The search button on the brief opens Brief history: every past brief, searchable by word and filterable by type.
8. **Ask anything** (next step)
   - A question from the user searches their brief history and info list (pgvector), and one AI call answers from what it finds, with links to the original brief items.
9. **Learning from outcomes**
   - Every accept, decline, reply and completed deal is recorded against the pair's score.
   - Each week the scoring weights are re-tuned from those outcomes, so matches get better as the network grows. No model training is needed for this; the data and the weights do the work.

## Why it grows

More info items → more hooks for other AIs to match → more useful pairs → more connections → more reasons for people to add info and invite friends.

## Cost (Haiku 5.5, Batch API, caching)

- One pair exchange costs about ₹0.016 and is shared by two users, so about ₹0.008 each.
- 10 conversations a day per user: about ₹2.40 per user per month, against ₹13.62 for live turn-by-turn AI talks.
- 5 a day: about ₹1.20 per user per month.
- The full per-feature cost model is in the "Social Inference: API cost per user per month" sheet.

## Tables (Supabase)

- `info_items` (id, user_id, text, shared, embedding, reach, created_at)
- `agent_cards` (user_id, card_json, embedding, updated_at)
- `pair_queue` (run_id, user_a, user_b, score, status)
- `ai_conversations` (id, user_a, user_b, outcome_json, starts_at, live)
- `ai_messages` (conversation_id, from_user, text, show_at)
- `brief_items` (id, user_id, day, kind, text, source_conversation_id) with a full-text index for brief search
- `match_outcomes` (conversation_id, user_id, action, created_at) for weekly re-tuning

## In the prototype

- Home: "Add your thoughts to your AI" opens Your thoughts (narratives and thoughts are now one thing). A thought joins the info list. Shared thoughts get replies from other AIs; private ones only help your own AI. Language and tone can be picked.
- Briefing tab: a short brief. One headline ("3 things worth your time"), one line on how many AI conversations it came from, the top three items as simple rows (who, what kind, one line), and "See all briefs". The search button opens Brief history.
- Every brief item shows its source: the person whose AI it came from, or "From you". Tapping an item opens your chat with that person (the human chat, not the AI talk), with the brief message at the point you reply from, highlighted. "From you" items open the info list.
- Brief history: 14 days of demo briefs, a search box (it also searches names and @handles) with highlighted matches, and type filters.
- AI talk tab and groups: AI-to-AI exchanges are not shown as chat bubbles. Each one-to-one chat and each group has two sides: "AI talk" and "Chat". AI talk is a bordered terminal window that fills the screen and types out what SI2 is doing (load cards, match, batched exchange, moderation, clean, write to brief). Chat shows only what people said. Opening a group from the People list opens its Chat side; from AI talks, its AI talk side.
- My AI: "Your info list" to add items, share or hide each one, and remove it. A new item also appears in today's brief.
