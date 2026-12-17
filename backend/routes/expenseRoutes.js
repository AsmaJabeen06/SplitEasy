const r=require('express').Router(),c=require('../controllers/expenseController'),{mutation}=require('../middleware/idempotency');
r.get('/',c.list);
r.get('/:id',c.one);
r.post('/',mutation(c.create,201));
r.patch('/:id',mutation(c.update,200));
r.delete('/:id',mutation(c.remove,200));
module.exports=r;
