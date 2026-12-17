const r=require('express').Router(),c=require('../controllers/auditController'),{mutation}=require('../middleware/idempotency');
r.get('/',c.list);
module.exports=r;
