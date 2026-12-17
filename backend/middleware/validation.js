const mongoose=require('mongoose');
function fail(message,status=400,code='VALIDATION_ERROR'){throw Object.assign(new Error(message),{status,code});}
function id(v){if(!mongoose.isValidObjectId(v))fail('Invalid ID');return v;}
function money(v,zero=false){if(!/^\d+(\.\d{1,2})?$/.test(String(v)))fail('Enter amount with at most two decimals');const [a,b='']=String(v).split('.');const p=Number(a)*100+Number(b.padEnd(2,'0'));if(!Number.isSafeInteger(p)||p<(zero?0:1))fail('Invalid amount');return p;}
function str(v){if(typeof v!=='string'||!v.trim())fail('Required text missing');return v.trim();}
module.exports={fail,id,money,str};
