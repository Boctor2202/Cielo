// Exports: choose the authority's format and the period, generate, and the real PDF it makes. Times are recording seconds.
window.CFG={
  titles:[
    {at:0,text:"Your logbook, *in your authority's format*.",sub:"EASA · UK CAA · FAA · CASA · TCCA · SACAA · HKCAD"},
    {at:3.0,text:"Pick *your format*."},
    {at:7.0,text:"Any period, *totals carried forward*."},
    {at:12.0,text:"One tap: *Generate*."},
    {at:15.4,text:"A real logbook, *page by page*."},
    {at:20.4,text:"Page totals and *grand total*."},
  ],
  chips:[
    {at:4.8,to:6.9,text:"FAA 14 CFR 61.51",x:470,y:1680},
    {at:10.6,to:11.9,text:"357 entries",icon:"≡",x:90,y:1680},
    {at:21.6,to:99,text:"Signed flights included",icon:"✍",x:300,y:1720},
  ],
  zoom:[[0,1,.5,.5],[3.0,1,.5,.5],[4.0,1.25,.25,.5],[6.6,1.25,.25,.5],[8.2,1.3,.42,.5],[11.6,1.3,.42,.5],[12.6,1.25,.78,.5],[14.4,1.25,.78,.5],[15.2,1,.5,.5],[40,1,.5,.5]],
  endTitle:"Print-ready, <span class='g'>whenever you need it</span>.",
};
