const mongoose=require('mongoose');
module.exports=async()=>{await mongoose.connect(process.env.MONGODB_URI); for(const n of ['Group','Member','Expense','Payment','AuditLog','IdempotencyKey']) await require('../models/'+n).init();};
