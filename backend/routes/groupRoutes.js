const r=require('express').Router(),c=require('../controllers/groupController'),{mutation}=require('../middleware/idempotency');
r.get('/',c.list);
r.get('/:id/members',c.members);
r.post('/:id/members',mutation(c.add,201));
r.delete('/:id/members/:memberId',mutation(c.remove,200));
r.get('/:id/summary',c.summary);
r.get('/:id/settlement',c.settlement);
r.patch('/:id/extras',mutation(c.extra,200));
module.exports=r;
