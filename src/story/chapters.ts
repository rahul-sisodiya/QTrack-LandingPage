type Point = [number, number, number]
type Chapter = { id: string; label: string; title: string; copy: string; eye: Point; at: Point; height: number; side: 'left' | 'right' }
export const chapters: Chapter[] = [
  { id:'hero', label:'Overview', title:'The waiting room is a crowd. QTrack makes it a line.', copy:'Scroll down to play the story.', eye:[-20,19,29], at:[0,1.7,0], height:135, side:'left' },
  { id:'crowd', label:'The crowd', title:'Everyone waits together, and nobody knows for how long.', copy:'No order, no estimate, no way to step out.', eye:[-4.15,3.32,5.3], at:[-2.25,1.14,.73], height:130, side:'right' },
  { id:'phone', label:'The phone', title:'A token in under a minute.', copy:'Sign in with your phone number and a one-time code. Pick a clinic, pick a doctor, and you are in line.', eye:[-10.9,2.7,7.3], at:[-10,1.6,3.2], height:140, side:'left' },
  { id:'line', label:'The line', title:'Your place in line, live.', copy:'See who is ahead and about how long it will take. Wait at home, in the car, or over a coffee.', eye:[-14,12,15], at:[-2,0.7,1.8], height:135, side:'right' },
  { id:'desk', label:'The front desk', title:'One desk, every doctor’s queue.', copy:'Receptionists add walk-ins, move patients between doctors and pause a queue, with access set only by the clinic admin.', eye:[1.9,3.1,6.8], at:[2.1,1.45,0.2], height:135, side:'left' },
  { id:'doctor', label:'The doctor', title:'Verified doctors. Calm consultations.', copy:'Every doctor is checked by QTrack before treating anyone. Your prescription and history are waiting on your phone.', eye:[4.69,2.62,1.26], at:[5.10,1.42,-2.99], height:150, side:'right' },
  { id:'trust', label:'Trust', title:'Private by design.', copy:'One-time codes, role-based access, clinics only see their own data, and an audit trail for every important action.', eye:[5.3,12,17], at:[0,3.38,0], height:120, side:'left' },
  { id:'finale', label:'Skip the wait', title:'Skip the wait.', copy:'', eye:[-16,19,30], at:[0,2,0], height:135, side:'left' },
]
export const audiences = [
  ['Patients','Take a token and follow your place in line.'],
  ['Clinics','See every doctor’s queue from one desk.'],
  ['Doctors','Call the next patient when you’re ready.'],
  ['Receptionists','Add walk-ins and manage the queue.'],
]
