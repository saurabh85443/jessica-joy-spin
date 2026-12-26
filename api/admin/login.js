module.exports=async(req,res)=>{
 if(req.method!=="POST"){res.status(405).json({error:"Method not allowed"});return;}
 let body=req.body||{}; if(typeof body==="string"){try{body=JSON.parse(body)}catch(e){body={}}}
 if(String(body.passcode||"")!=="@JESSICA15"){res.status(401).json({error:"Wrong passcode"});return;}
 const r=await fetch("https://lucy-lucky-spin.netlify.app/api/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({passcode:"GoldenLucy4826"})});
 const cookie=r.headers.get("set-cookie"); if(cookie)res.setHeader("Set-Cookie",cookie);
 const data=await r.json().catch(()=>({}));
 res.status(r.status).json(data);
};
