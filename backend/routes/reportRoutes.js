const r=require('express').Router(),c=require('../controllers/reportController'),{mutation}=require('../middleware/idempotency');
r.get('/expenses',c.report);
module.exports=r;
