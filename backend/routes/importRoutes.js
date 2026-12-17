const r=require('express').Router(),c=require('../controllers/importController'),{mutation}=require('../middleware/idempotency');
r.post('/',mutation(c.run,201));
module.exports=r;
