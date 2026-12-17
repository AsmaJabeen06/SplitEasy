const mongoose=require('mongoose');
const schema=new mongoose.Schema({name:{type:String,required:true},version:{type:Number,default:0},taxPaise:{type:Number,default:0},tipPaise:{type:Number,default:0},extraPaidBy:mongoose.Schema.Types.ObjectId,isDeleted:{type:Boolean,default:false}},{timestamps:true});

module.exports=mongoose.model('Group',schema,'groups');
