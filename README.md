# SplitEasy Phase 2 — practice implementation

Node 22+, Express 5, Mongoose 8, MongoDB replica set (Atlas recommended), HTML/CSS/Bootstrap 5 and vanilla JS. No authentication. Bootstrap CSS is loaded from CDN.

## Setup
1. npm install
2. Set MONGODB_URI in .env to a dedicated practice database on Atlas or a local replica set. Never commit credentials. The default localhost URI must be changed if it is not a replica set.
3. npm run seed (DESTRUCTIVE: clears all six project collections in the configured database; use only a practice database).
4. npm start; open http://localhost:5000.

## API table (prefix /api/v1)
| Method | Path | Purpose |
|---|---|---|
| GET | /groups | List groups |
| GET/POST | /groups/:id/members | List/add members |
| DELETE | /groups/:id/members/:memberId | Soft delete unused member |
| GET | /groups/:id/summary | Dashboard, amounts in paise |
| GET | /groups/:id/settlement | Settlement amounts in rupees |
| PATCH | /groups/:id/extras | Tax/tip in rupees |
| GET/POST | /expenses | List/create |
| GET/PATCH/DELETE | /expenses/:id | Read/update/soft delete |
| POST | /payments | Repay in rupees |
| GET | /reports/expenses?groupId=... | Aggregation reports |
| POST | /import | Import members/expenses |
| GET | /auditlogs?recordId=... | Audit records |

Expense body: groupId, description, category, amount (rupees), paidBy (member ID), participants (array of member IDs), splitType (equal/custom), customShares (member ID to rupee amount for custom). Payment body: groupId, from, to (IDs or names), amount. Optional Idempotency-Key on POST. Group version updates inside transactions serialize mutations; payment validation reads balances within that transaction. Audit records and idempotency response are committed together with business writes.

## Demo
Seed gives Hotel 4000 Rahul, Food 2000 Priya, Cab 1000 Arjun, Tickets 1000 Rahul. Add Dinner 1000 Food paid by Sneha, participants Rahul/Priya/Arjun. Record Sneha -> Rahul 500. Expected total 9000, repaid 500; balances 2166.66, -333.33, -1333.33, -500. Settlement Arjun 1333.33, Sneha 500, Priya 333.33 to Rahul.

Concurrency test: reseed, add Dinner only, then run ten parallel POST /payments with amount 500 and different/no keys. Expect two 201 and eight 409. Reset after testing. Repeat a POST with same key to verify identical response. Delete an expense and inspect isDeleted and audit logs. For indexes use mongosh db.expenses.find({groupId:ObjectId("GROUP_ID"),isDeleted:false}).sort({createdAt:1}).explain("executionStats"); compare with a natural scan using hint({$natural:1}) on practice data. Report pipeline is in reportController.js.

## Migration and limitations
Import accepts {groupId,members:["Rahul",...],expenses:[{id,description,category,amount,paidBy:"Rahul",participants:["Rahul"],splitType:"equal"}]}. Existing Phase 1 source was not supplied, so adapt its actual LocalStorage keys/shape if different. Import uses source IDs or a content hash for deduplication. History is a list of stored expenses rather than saved calculation snapshots. Reports cover expense records, not group-level tax/tip extras. UI is recreated from references, not original source. Live MongoDB and browser tests are required before relying on this implementation. Use only for practice, not in a challenge that prohibits AI or ready-made projects.
