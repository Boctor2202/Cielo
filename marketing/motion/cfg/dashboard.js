// Dashboard: the home screen of a working pilot, widget by widget. Times are recording seconds.
window.CFG={
  titles:[
    {at:0,text:"Your whole career, *at a glance*."},
    {at:5.2,text:"Every hour, *month by month*."},
    {at:13.2,text:"Goals and recency, *tracked*."},
    {at:17.8,text:"Expiries and *FTL limits*."},
  ],
  chips:[
    {at:3,to:5.2,text:"PIC · Night · IFR",icon:"Σ",x:470,y:1640},
    {at:8.6,to:12.4,text:"All time or 12 months",icon:"↻",x:80,y:1660},
    {at:14,to:17.4,text:"2,000 h goal · 92%",icon:"◎",x:420,y:1640},
    {at:19.8,to:99,text:"Never miss a renewal",x:120,y:1700},
  ],
  // [rec time, scale, focus y, focus x]
  zoom:[[0,1,.5,.5],[1.8,1,.5,.5],[2.6,1.25,.3,.5],[4.8,1.25,.3,.5],[5.6,1,.5,.5],[6.8,1,.5,.5],[7.5,1.28,.3,.5],[12.6,1.28,.3,.5],[13.3,1,.5,.5],[18.8,1,.5,.5],[19.6,1.22,.6,.5],[40,1.22,.6,.5]],
  endTitle:"Your career, <span class='g'>always up to date</span>.",
};
