const mongoose=require('mongoose');
const schema=new mongoose.Schema({collection:String,recordId:mongoose.Schema.Types.ObjectId,action:String,oldValue:mongoose.Schema.Types.Mixed,newValue:mongoose.Schema.Types.Mixed,time:Date,isDeleted:{type:Boolean,default:false}},{timestamps:true});

module.exports=mongoose.model('AuditLog',schema,'auditlogs');
