const mongoose=require('mongoose');
const schema=new mongoose.Schema({groupId:{type:mongoose.Schema.Types.ObjectId,required:true},description:{type:String,required:true},category:{type:String,required:true},amountPaise:{type:Number,required:true,min:1},paidBy:{type:mongoose.Schema.Types.ObjectId,required:true},splitType:{type:String,enum:['equal','custom'],required:true},shares:[{memberId:mongoose.Schema.Types.ObjectId,paise:Number}],date:String,importKey:String,isDeleted:{type:Boolean,default:false}},{timestamps:true});
schema.index({groupId:1,createdAt:1});schema.index({groupId:1,importKey:1},{unique:true,partialFilterExpression:{isDeleted:false,importKey:{$type:'string'}}});
module.exports=mongoose.model('Expense',schema,'expenses');
