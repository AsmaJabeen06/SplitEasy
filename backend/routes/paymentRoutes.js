const r=require('express').Router(),c=require('../controllers/paymentController'),{mutation}=require('../middleware/idempotency');
r.post('/',mutation(c.create,201));
module.exports=r;
