const mongoose=require('mongoose');
const schema=new mongoose.Schema({groupId:{type:mongoose.Schema.Types.ObjectId,required:true},from:{type:mongoose.Schema.Types.ObjectId,required:true},to:{type:mongoose.Schema.Types.ObjectId,required:true},amountPaise:{type:Number,required:true,min:1},isDeleted:{type:Boolean,default:false}},{timestamps:true});
schema.index({groupId:1,createdAt:1});
module.exports=mongoose.model('Payment',schema,'payments');
