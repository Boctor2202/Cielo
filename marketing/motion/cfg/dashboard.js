// Dashboard: the home screen of a working pilot, widget by widget. Times are recording seconds.
window.CFG={
  titles:[
    {at:0,text:"Your whole career, *at a glance*."},
    {at:4.6,text:"Every hour, *month by month*."},
    {at:10.4,text:"Goals and recency, *tracked*."},
    {at:15.6,text:"Expiries and *FTL limits*."},
  ],
  chips:[
    {at:2.6,to:4.6,text:"PIC · Night · IFR",icon:"Σ",x:470,y:1640},
    {at:7.4,to:10.2,text:"All time or 12 months",icon:"↻",x:80,y:1660},
    {at:11.6,to:15.2,text:"2,000 h goal · 92%",icon:"◎",x:420,y:1640},
    {at:17.8,to:99,text:"Never miss a renewal",x:120,y:1700},
  ],
  // [rec time, scale, focus y, focus x]
  zoom:[[0,1,.5,.5],[1.4,1,.5,.5],[2.2,1.25,.3,.5],[4.4,1.25,.3,.5],[5.2,1,.5,.5],[6.4,1,.5,.5],[7.1,1.28,.3,.5],[10,1.28,.3,.5],[10.8,1,.5,.5],[17,1,.5,.5],[17.8,1.22,.6,.5],[40,1.22,.6,.5]],
  endTitle:"Your career, <span class='g'>always up to date</span>.",
};
