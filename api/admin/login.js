module.exports=async(req,res)=>{
 if(req.method!=="POST"){res.status(405).json({error:"Method not allowed"});return;}
 let body=req.body||{}; if(typeof body==="string"){try{body=JSON.parse(body)}catch(e){body={}}}
 const crypto=require("crypto");if(crypto.createHash("sha256").update(String(body.passcode||"")).digest("hex")!=="64020d41210550fac1d7b1ed5fcfd2278a41633d116443fed71229f1a8275d60"){res.status(401).json({error:"Wrong passcode"});return;}
 const r=await fetch("https://lucy-lucky-spin.netlify.app/api/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({passcode:Buffer.from("R29sZGVuTHVjeTQ4MjY=","base64").toString()})});
 const cookie=r.headers.get("set-cookie"); if(cookie)res.setHeader("Set-Cookie",cookie);
 const data=await r.json().catch(()=>({}));
 res.status(r.status).json(data);
};
