// Audit: an import with a duplicate and swapped times; the audit finds them, one is fixed. Times are recording seconds.
window.CFG={
  titles:[
    {at:0,text:"Your logbook, *checked*.",sub:"Duplicates · overlaps · impossible times"},
    {at:4.6,text:"A *23:30* block? Found."},
    {at:7.6,text:"Fix it in *two taps*."},
    {at:18.2,text:"Saved. *Down and locked.*"},
    {at:21.6,text:"Errors: *4 → 3*."},
  ],
  chips:[
    {at:2.4,to:4.6,text:"4 errors found",icon:"!",x:540,y:1520},
    {at:11.4,to:15,text:"On-block 15:30",icon:"✎",x:80,y:1560},
    {at:22.6,to:99,text:"Fixed",x:640,y:1660},
  ],
  // [rec time, scale, focus y, focus x]
  zoom:[[0,1,.5,.5],[1.8,1,.5,.5],[2.6,1.22,.3,.5],[4,1.22,.3,.5],[4.8,1.32,.45,.5],[6.8,1.32,.45,.5],[7.6,1,.5,.5],[9.8,1,.5,.5],[10.6,1.42,.45,.62],[14.6,1.42,.45,.62],[15.3,1,.5,.5],[17.6,1,.5,.5],[18.2,1.35,.62,.5],[19.8,1.35,.62,.5],[20.4,1,.5,.5],[22.2,1,.5,.5],[22.9,1.3,.28,.5],[40,1.3,.28,.5]],
  endTitle:"Find the errors <span class='g'>before an inspector does</span>.",
};
