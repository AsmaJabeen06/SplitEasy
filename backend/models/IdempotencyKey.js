const mongoose=require('mongoose');
const schema=new mongoose.Schema({key:{type:String,required:true,unique:true},status:Number,response:mongoose.Schema.Types.Mixed,isDeleted:{type:Boolean,default:false}},{timestamps:true});

module.exports=mongoose.model('IdempotencyKey',schema,'idempotencykeys');
