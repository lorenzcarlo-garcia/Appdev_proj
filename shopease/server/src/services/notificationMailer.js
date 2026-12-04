const nodemailer=require('nodemailer');
const statusLabels={'Under Investigation':'is now being investigated','Scheduled for Action':'has been scheduled for action','Resolved':'has been resolved'};
function notificationMailer(config){
  const {user,appPassword}=config.gmail||{};
  const configured=typeof user==='string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user) && typeof appPassword==='string' && /^[a-zA-Z0-9]{16}$/.test(appPassword);
  const transport=configured?nodemailer.createTransport({
    host:'smtp.gmail.com',port:587,secure:false,
    auth:{user,pass:appPassword},
    connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,
    pool:true,maxConnections:2,maxMessages:50,
    logger:false,debug:false,disableFileAccess:true,disableUrlAccess:true,
  }):null;
  return {
    configured,
    async sendStatusUpdate({to,referenceNo,status}){
      if(!transport) return;
      const label=statusLabels[status]||`updated to: ${status}`;
      await transport.sendMail({
        from:{name:'BantayLog',address:user},to,
        subject:`BantayLog update: ${referenceNo}`,
        text:`Good day,\n\nYour report ${referenceNo} ${label}.\n\nLog in to BantayLog to view the full details and any remarks from barangay personnel.\n\nBantayLog — Barangay Sta. Ana, Pateros\n\nThis is an automated message. Do not reply to this email.`,
      });
    },
    close:()=>transport?.close(),
  };
}
module.exports={notificationMailer};
