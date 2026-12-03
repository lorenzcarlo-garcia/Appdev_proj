const express=require('express');
// Unauthenticated, read-only lookups needed before sign-in (e.g. the registration form).
module.exports=db=>{
  const router=express.Router();
  router.use((req,res,next)=>{res.set('Cache-Control','no-store');next();});
  // Active puroks only, names and ids, so a new resident can pick their purok when registering.
  router.get('/puroks',async(req,res)=>{
    try{
      const [rows]=await db.execute('SELECT id, name FROM report_areas WHERE is_active = 1 ORDER BY name, id');
      res.json({success:true,puroks:rows});
    }catch{res.status(503).json({success:false,message:'Purok list is unavailable right now. Please try again.'});}
  });
  return router;
};
