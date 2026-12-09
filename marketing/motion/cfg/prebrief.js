// Pre-briefing: legs from the roster, you, NOTAMs sorted by importance, NOTAM map, weather, full list. Times are recording seconds.
window.CFG={
  titles:[
    {at:0,text:"Your pre-briefing, *from your roster*.",sub:"Every leg, every day"},
    {at:1.3,text:"Report, max FDP and *your margin*."},
    {at:3.4,text:"Your recency, sleep and *documents*."},
    {at:7.4,text:"The NOTAMs that matter, *first*."},
    {at:11.0,text:"NOTAMs *on the map*."},
    {at:17.0,text:"Weather and *the runway in use*."},
    {at:21.2,text:"Every NOTAM, *sorted and readable*."},
  ],
  chips:[
    {at:1.6,to:3.0,text:"Margin 7:05",icon:"⏱",x:560,y:1680},
    {at:8.8,to:10.8,text:"Critical first",icon:"!",x:90,y:1680},
    {at:13.6,to:16.8,text:"Areas & obstacles",icon:"▲",x:420,y:1700},
  ],
  zoom:[[0,1,.5,.5],[1.0,1,.5,.5],[1.8,1.3,.45,.5],[2.9,1.3,.45,.5],[3.4,1,.5,.5],[7.6,1,.5,.5],[8.4,1.3,.33,.5],[10.4,1.3,.33,.5],[11,1,.5,.5],[13.2,1,.5,.5],[14,1.28,.5,.5],[16.4,1.28,.5,.5],[17,1,.5,.5],[18.4,1,.5,.5],[19.2,1.25,.45,.5],[20.4,1.25,.45,.5],[21,1,.5,.5],[40,1,.5,.5]],
  endTitle:"Brief in <span class='g'>two minutes</span>.",
};
