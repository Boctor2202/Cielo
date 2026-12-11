import json,os
os.chdir("/home/user/fv/marketing/motion")
R={
"pov-call":dict(cut=[["ftl-light",0,6.39]],pre=dict(dur=5.6,pov="POV: Crew Control calls on your *day off*",kind="call",title="Crew Control",sub="incoming call… (3rd time)",avatar="📞",stop=5.6,caps=[dict(at=1.7,text="Me: *pretending I'm asleep* 😴"),dict(at=3.7,text="Them: *calling again* 📞📞")]),
  titles=[dict(at=0,text="Me checking if that's even *legal*.")],end="Tag the pilot who *never picks up* 👇",sub="Geardown · your FTL margin at a glance"),
"pov-layover":dict(cut=[["layover-light",10.5,14.0],["layover-light",17.0,21.35]],pre=dict(dur=5.8,pov="POV: the crew chat on a *26h layover*",kind="chat",title="Crew 🇵🇹 Lisbon",sub="Capt, FO and 4 cabin crew",avatar="🏨",msgs=[dict(at=.9,who="Capt. Marc",c="#60a5fa",text="Dinner tonight? 🍽️"),dict(at=1.7,who="Julie",c="#f472b6",text="Sure, where?"),dict(at=2.5,who="Tom (FO)",c="#facc15",text="The place from 2019?"),dict(at=3.3,who="Julie",c="#f472b6",text="Closed 💀"),dict(at=4.2,me=True,text="Hold on, I got this")]),
  titles=[dict(at=0,text="I pick the *hotel*…"),dict(at=3.5,text="Best spots nearby, *ranked*.")],end="Tag your *layover crew* 👇",sub="Geardown · the pilot logbook"),
"pov-0247":dict(cut=[["roster-light",0,3.4],["dashboard-light",0.6,3.6]],pre=dict(dur=5.6,pov="POV: you land at *02:47*",kind="notif",time="02:47",date="Wednesday · LPPT → LFPG",notifs=[dict(at=.8,icon="🛬",app="Flight",title="On blocks 02:47",body="Duty ended. Finally."),dict(at=2.0,icon="📓",app="Reminders",title="Fill in your logbook",body="Times, night, landings, PIC…",shake=True)],caps=[dict(at=3.4,text="Me at 02:47: *absolutely not* 🙃")]),
  titles=[dict(at=0,text="Already in. *From my roster.*"),dict(at=3.4,text="Totals *up to date*.")],end="Tag a pilot who logs *the next morning* 👇",sub="Geardown · the pilot logbook"),
"pov-medical":dict(cut=[["licences-light",0,3.0],["licences-light",4.0,8.0]],pre=dict(dur=5.6,pov="POV: your medical expires in *3 days*",kind="notif",time="07:12",date="Monday",notifs=[dict(at=.8,icon="🩺",app="Mail · AME office",title="Class 1 medical",body="Reminder: expires in 3 days",shake=True),dict(at=2.1,icon="📅",app="AME booking",title="Next available slot",body="In 6 weeks 🙂",shake=True)],caps=[dict(at=3.4,text="Me: 😱😱😱")]),
  titles=[dict(at=0,text="Days left, *at a glance*."),dict(at=3.0,text="Reminded *before* it expires.")],end="Tag the pilot who *forgot their medical* 👇",sub="Geardown · licences, medical, ratings"),
"pov-recruiter":dict(cut=[["jobs-light",14.5,16.0],["jobs-light",19.0,20.3],["jobs-light",20.5,23.96]],pre=dict(dur=6.0,pov="POV: the airline recruiter *finally* replies",kind="chat",title="Airline Recruiting",sub="Talent team",avatar="💼",msgs=[dict(at=.8,who="Recruiter",c="#60a5fa",text="Hi! Before your interview, please send:"),dict(at=1.7,who="Recruiter",c="#60a5fa",text="Total time, PIC, multi-crew, hours on type, last 90 days 🙂"),dict(at=2.8,who="Recruiter",c="#60a5fa",text="By tomorrow 9am."),dict(at=3.7,me=True,text="Sure! 🙂")],caps=[]),
  titles=[dict(at=0,text="My CV, *built from my flights*."),dict(at=2.8,text="Made for *AI screening*.")],end="Tag a pilot *job hunting* right now 👇",sub="Geardown · the pilot logbook"),
"pov-1500":dict(cut=[["unlock-light",0.45,4.0]],pre=dict(dur=5.6,pov="POV: you finally hit *1,500 hours*",kind="counter",a=1487.3,b=1500.0,from_t=.9,to_t=4.0,label="TOTAL FLIGHT TIME",caps=[dict(at=4.3,text="*ATPL unlocked* 🎉")]),
  titles=[dict(at=0,text="And the app *celebrates* it.")],end="Drop your hours *in the comments* 👇",sub="Geardown · the pilot logbook"),
"pov-captain":dict(cut=[["audit-light",0,2.0],["audit-light",9.5,12.96]],pre=dict(dur=6.0,pov="POV: the captain checks your logbook *before the sim check*",kind="chat",title="Capt. Moore",sub="online",avatar="👨‍✈️",msgs=[dict(at=1.0,text="Checked your logbook pages 📓"),dict(at=1.9,text="Your totals don't add up."),dict(at=2.8,text="Page 14. And 22. And 31."),dict(at=3.8,me=True,text="…")],caps=[dict(at=4.4,text="Me: *sweating* 🥵")]),
  titles=[dict(at=0,text="Now errors are *flagged for me*.")],end="Tag the pilot whose *totals never match* 👇",sub="Geardown · the pilot logbook"),
"pov-4am":dict(cut=[["sleep-light",1.5,6.49]],pre=dict(dur=5.6,pov="POV: 04:15 report after *3 days of jet lag*",kind="alarm",time="03:15",label="Report 04:15 · CDG",ring=.6,stop=3.2,caps=[dict(at=1.3,text="My body clock: *it's 21:15* 🌙"),dict(at=3.3,text="Me: *slept 2 hours* 🫠")]),
  titles=[dict(at=0,text="Now I sleep on *my body clock*.")],end="Tag a pilot who *never sleeps* 👇",sub="Geardown · the pilot logbook"),
}
for n,r in R.items():
    open(f"cut/{n}.cjs","w").write("module.exports = "+json.dumps(r["cut"])+";\n")
    L=sum(b-a for _,a,b in r["cut"])
    cfg=dict(intro=0,light=True,pre=r["pre"],titles=r["titles"],chips=[],zoom=[[0,1,.5,.5]],recLen=round(L,2),end=3.2,endTitle=__import__("re").sub(r"\*([^*]+)\*",r"<span class='g'>\1</span>",r["end"]),endSub=r["sub"])
    open(f"cfg/{n}.js","w").write(f"// POV reel {n}\nwindow.CFG="+json.dumps(cfg,ensure_ascii=False,indent=1)+";\n")
    os.system(f"node build-story.cjs {n} | tail -1")
