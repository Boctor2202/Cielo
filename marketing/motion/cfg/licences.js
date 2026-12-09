// Licences, medical and ratings: expiry dates, days left, recency and revalidation. Times are recording seconds.
window.CFG={
  recLen:19,
  titles:[
    {at:0,text:"Never let a licence *expire*."},
    {at:3.6,text:"Every rating and medical, *days left*."},
    {at:9.4,text:"Expired? You *know it first*."},
    {at:12.6,text:"Recency and revalidation, *tracked*."},
  ],
  chips:[
    {at:1.0,to:3.4,text:"Class 1 · 25 days left",icon:"!",x:330,y:1500},
    {at:5.2,to:9.2,text:"Days left, at a glance",icon:"◷",x:150,y:1640},
    {at:14.4,to:99,text:"Reminder before each expiry",icon:"🔔",x:180,y:1680},
  ],
  zoom:[[0,1,.5,.5],[0.6,1,.5,.5],[1.3,1.3,.34,.5],[3.0,1.3,.34,.5],[3.8,1,.5,.5],[9.2,1,.5,.5],[10.0,1.3,.3,.5],[12.2,1.3,.3,.5],[13.0,1,.5,.5],[30,1,.5,.5]],
  endTitle:"Every expiry date, <span class='g'>under control</span>.",
};
