// The Booking API can create a Teklif even for an unpaid pay-at-hotel stay.
// This is part of the single claimed create operation, never an HTTP route.
// Authenticate to the hotel's own PMS and validate the just-created card.
// An existing guest's reference or a browser-supplied voucher is never used.
const endpoint = "https://api.s07.elektraweb.com/";
const hotel = 30560;
const reservation = 2;
const offer = 8;

export function frontOffice(raw, request = fetch) {
  return async ({ reference, voucher, stay, rate, expectedGuests=null, neutralIndices=[] }) => {
    if (!/^[1-9]\d{0,14}$/.test(reference) || !/^PP-[0-9a-f]{16}$/.test(voucher)) return "identity";
    let stage = "config";
    const signal = AbortSignal.timeout(neutralIndices.length ? 22000 : 11500);
    const post = async (body) => {
      const r = await request(endpoint, {
        method: "POST", redirect: "error", signal, headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok || !data || data.Success === false || data.success === false || data.error) {
        const message = String(data?.Message ?? data?.message ?? data?.error ?? "");
        const reason = r.status === 403 || /permission|yetki|authoriz|access denied/i.test(message) ? "denied" :
          /column|field|alan adı/i.test(message) ? "field" : /availability|müsait|doluluk|overbook/i.test(message) ? "inventory" :
          /licen[cs]|lisans/i.test(message) ? "license" : "rejected";
        stage += "_" + reason + "_" + r.status;
        throw new Error("PMS rejected request");
      }
      return data;
    };
    try {
      const c = JSON.parse(raw);
      if (Number(c?.hotelId) !== hotel || c.username !== "pelitsales" || typeof c.password !== "string" || !c.password) return stage;
      stage = "login";
      const login = await post({ Action: "Login", Tenant: String(hotel), Usercode: c.username, Password: c.password });
      const LoginToken = login?.LoginToken;
      if (!LoginToken || typeof LoginToken !== "string" || Number(login.Tenancy?.HOTELID ?? login.HotelId) !== hotel ||
          Number(login.Tenancy?.STDUSERID ?? login.UserId) !== 357823) return "wrong_operator";
      const ID = Number(reference);
      stage = "read";
      const data = await post({
        Action: "Select", Object: "HOTEL_RES", LoginToken,
        Select: ["ID", "HOTELID", "VOUCHERNO", "RESSTATEID", "CHECKIN", "CHECKOUT", "ROOMTYPEID", "BOARDTYPEID",
          "ROOMCOUNT", "ADULT", "BABY", "CHD1", "CHD2", "TOTALPRICE", "CURRENCYID"],
        Where: Object.entries({ HOTELID: hotel, ID, VOUCHERNO: voucher })
          .map(([Column, Value]) => ({ Column, Operator: "=", Value })),
        Paging: { Current: 1, ItemsPerPage: 2 },
      });
      const rows = data.ResultSets?.[0] ?? data[0];
      if (!Array.isArray(rows) || rows.length !== 1) return rows?.length === 0 ? "missing" : "ambiguous";
      const row = rows[0];
      if (row.ID !== ID || row.HOTELID !== hotel || row.VOUCHERNO !== voucher) return "mismatch";
      if (row.RESSTATEID !== offer && !(neutralIndices.length && row.RESSTATEID===reservation)) return Number.isInteger(row.RESSTATEID) ? "state_" + row.RESSTATEID : "state_unknown";
      if (row.CHECKIN?.slice(0, 10) !== stay.from || row.CHECKOUT?.slice(0, 10) !== stay.to) return "dates";
      if (row.ROOMTYPEID !== rate.ids["room-type-id"] || row.ROOMCOUNT !== 1 || row.BOARDTYPEID !== rate.ids["board-type-id"]) return "room";
      if (row.ADULT !== stay.adults || (row.BABY ?? 0) + (row.CHD1 ?? 0) + (row.CHD2 ?? 0) !== stay.ages.length) return "occupancy";
      if(neutralIndices.length){
        stage="neutral_read";
        const norm=x=>String(x??"").normalize("NFC").trim().replace(/\s+/g," ").toLocaleLowerCase("tr-TR");
        if(!Array.isArray(expectedGuests)||expectedGuests.length!==stay.adults+stay.ages.length||
           !neutralIndices.every(i=>Number.isInteger(i)&&i>=0&&i<stay.adults)||row.CURRENCYID!==142||
           !Number.isFinite(Number(row.TOTALPRICE))||Math.abs(Math.round(Number(row.TOTALPRICE)*100)-Math.round(rate.offer.total*100))>1)return "neutral_terms";
        const read=async()=>{
          const data=await post({Action:"Select",Object:"RES_NAME",LoginToken,
           Select:["ID","HOTELID","RESID","SORTORDER","NAME","LNAME","TITLEID","GENDER","ISDELETED"],
           Where:[{Column:"HOTELID",Operator:"=",Value:hotel},{Column:"RESID",Operator:"=",Value:ID}],
           Paging:{Current:1,ItemsPerPage:expectedGuests.length+1}});
          const rows=data?.ResultSets?.[0]??data?.[0];
          if(!Array.isArray(rows)||rows.length!==expectedGuests.length||new Set(rows.map(r=>r.ID)).size!==rows.length||
             !rows.every(r=>Number.isSafeInteger(r.ID)&&r.HOTELID===hotel&&r.RESID===ID&&!r.ISDELETED&&Number.isInteger(r.SORTORDER)))return null;
          const sorted=rows.slice().sort((a,b)=>a.SORTORDER-b.SORTORDER);
          if(new Set(sorted.map(r=>r.SORTORDER)).size!==sorted.length||!sorted.every((r,i)=>norm(r.NAME)===norm(expectedGuests[i].name)&&norm(r.LNAME)===norm(expectedGuests[i].surname)))return null;
          return sorted;
        };
        const rows=await read();
        if(!rows||!neutralIndices.every(i=>rows[i].GENDER==null&&(rows[i].TITLEID===1||rows[i].TITLEID==null)))return "neutral_mismatch";
        stage="neutral_clear";
        for(const i of neutralIndices)if(rows[i].TITLEID===1){
           const changed=await post({Action:"Update",Object:"RES_NAME",LoginToken,Row:{ID:rows[i].ID,TITLEID:null},SelectAfterUpdate:["ID","TITLEID","GENDER"]});
           if(changed.Success!==true||changed.RowsAffected!==1)return "neutral_update";
        }
        stage="neutral_verify";
        const after=await read();
        if(!after||!after.every((r,i)=>r.ID===rows[i].ID)||!neutralIndices.every(i=>after[i].TITLEID==null&&after[i].GENDER==null))return "neutral_verify";
        if(row.RESSTATEID===reservation)return "neutral_verified";
      }
      // Only promote the matched new offer. This does not post a payment.
      stage = "promote";
      const result = await post({
        Action: "Update", Object: "HOTEL_RES", LoginToken, Row: { ID, RESSTATEID: reservation },
        SelectAfterUpdate: ["ID", "RESSTATEID"],
      });
      return result.Success === true && result.RowsAffected === 1 ? "updated" : "check_required";
    } catch { return stage; }
  };
}
