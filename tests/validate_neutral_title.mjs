import assert from 'node:assert/strict';
import {guestListFor,createProvider} from '../supabase/functions/_shared/elektra-booking.mjs';
import {frontOffice} from '../supabase/functions/_shared/elektra-office.mjs';
const stay={from:'2027-01-15',to:'2027-01-16',adults:2,ages:[],lang:'en'};
const rate={ids:{'room-type-id':450790,'board-type-id':79963},offer:{total:1565.04}};
const guest={first:'Test',last:'Neutralcan',birthday:'1993-05-01',phone:'+12025550100'};
const expectedGuests=guestListFor(stay,rate,guest);assert.deepEqual(expectedGuests.map(x=>[x['title-id'],x.name,x.surname]),[[1,'Test','Neutralcan'],[1,'NONAME','NONAME']]);
const rows=expectedGuests.map((g,i)=>({ID:100+i,HOTELID:30560,RESID:33,SORTORDER:i+1,NAME:g.name,LNAME:g.surname,TITLEID:1,GENDER:null}));
let status=8, writes=0;
const handler=frontOffice(JSON.stringify({hotelId:30560,username:'pelitsales',password:'test'}),async(_,o)=>{
 const q=JSON.parse(o.body);
 if(q.Action==='Login')return Response.json({LoginToken:'test',Tenancy:{HOTELID:30560,STDUSERID:357823}});
 if(q.Action==='Select')return Response.json({ResultSets:[q.Object==='HOTEL_RES'?[{ID:33,HOTELID:30560,VOUCHERNO:'PP-0123456789abcdef',RESSTATEID:status,CHECKIN:stay.from,CHECKOUT:stay.to,ADULT:2,ROOMCOUNT:1,ROOMTYPEID:450790,BOARDTYPEID:79963,CURRENCYID:142,TOTALPRICE:1565.04}]:rows]});
 if(q.Action==='Update'){writes++;if(q.Object==='RES_NAME')rows.find(r=>r.ID===q.Row.ID).TITLEID=q.Row.TITLEID;else status=q.Row.RESSTATEID;return Response.json({Success:true,RowsAffected:1})}
 throw Error('unexpected')
});
assert.equal(await handler({reference:'33',voucher:'PP-0123456789abcdef',stay,rate,expectedGuests,neutralIndices:[0,1]}),'updated');
assert.equal(status,2);assert.equal(writes,3);assert(rows.every(r=>r.TITLEID==null&&r.GENDER==null));
rows[0].GENDER=1;assert.equal(await handler({reference:'33',voucher:'PP-0123456789abcdef',stay,rate,expectedGuests,neutralIndices:[0,1]}),'neutral_mismatch');assert.equal(writes,3);
for(const title of [undefined,null,'','na'])assert(guestListFor(stay,rate,{...guest,title}));
for(const title of [5,'child',false])assert.equal(guestListFor(stay,rate,{...guest,title}),null);
console.log('PASS title optional, exact PMS cleanup before confirmation, no writes on mismatch');
