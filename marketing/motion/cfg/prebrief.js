// Pre-briefing: legs from the roster, NOTAMs sorted by importance, weather, NOTAMs on the map. Times are recording seconds.
window.CFG={
  titles:[
    {at:0,text:"Your pre-briefing, *from your roster*.",sub:"Every leg, every day"},
    {at:1.4,text:"Report, max FDP and *your margin*."},
    {at:4.9,text:"The NOTAMs that matter, *first*."},
    {at:8.8,text:"Weather and *the runway in use*."},
    {at:13.0,text:"Every NOTAM, *sorted and readable*."},
    {at:19.4,text:"NOTAMs *on the map*."},
  ],
  chips:[
    {at:3.2,to:4.8,text:"Margin 7:05",icon:"⏱",x:560,y:1680},
    {at:6.6,to:8.7,text:"Critical first",icon:"!",x:90,y:1680},
    {at:21.6,to:99,text:"Areas & obstacles",icon:"▲",x:420,y:1700},
  ],
  zoom:[[0,1,.5,.5],[1.4,1,.5,.5],[2.8,1.3,.3,.5],[4.6,1.3,.3,.5],[6.3,1.3,.33,.5],[8.5,1.3,.33,.5],[9.4,1,.5,.5],[10.4,1.25,.5,.5],[12.4,1.25,.5,.5],[13.2,1,.5,.5],[20.6,1,.5,.5],[21.6,1.28,.33,.5],[40,1.28,.33,.5]],
  endTitle:"Brief in <span class='g'>two minutes</span>.",
};
