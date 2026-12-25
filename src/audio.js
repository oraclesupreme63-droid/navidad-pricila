// Handmade original music-box composition using Web Audio.
// No pre-recorded music, no downloads and no microphone permissions.
export class Score {
 constructor(onState=()=>{}){this.context=null;this.master=null;this.enabled=false;this.timer=null;this.voices=new Set();this.onState=onState;this.generation=0}
 async toggle(){if(this.enabled){this.stop();return false}return this.start()}
 async start(){
  if(this.enabled)return true;
  try{
   const AudioContext=window.AudioContext||window.webkitAudioContext;
   if(!AudioContext)throw Error('Audio unsupported');
   this.context??=new AudioContext();
   if(!this.master){this.master=this.context.createGain();this.master.gain.value=.40;this.master.connect(this.context.destination)}
   await this.context.resume();this.enabled=true;this.onState(true);this.playPhrase();this.timer=setInterval(()=>this.playPhrase(),12500);return true;
  }catch(e){this.onState(false);return false}
 }
 stop(){this.enabled=false;clearInterval(this.timer);this.generation++;for(const v of this.voices){try{v.stop()}catch{}}this.voices.clear();this.onState(false)}
 note(midi,when,amplitude=.07,length=1.6,type='sine'){
  if(!this.enabled)return;
  const a=this.context,osc=a.createOscillator(),gain=a.createGain();
  osc.type=type;osc.frequency.value=440*Math.pow(2,(midi-69)/12);
  gain.gain.setValueAtTime(.0001,when);gain.gain.exponentialRampToValueAtTime(amplitude,when+.025);gain.gain.exponentialRampToValueAtTime(.0001,when+length);
  osc.connect(gain);gain.connect(this.master);osc.start(when);osc.stop(when+length+.04);this.voices.add(osc);osc.onended=()=>{this.voices.delete(osc);osc.disconnect();gain.disconnect()}
 }
 playPhrase(){
  if(!this.enabled)return;
  const a=this.context.currentTime+.08;
  // An original 24-note melody in a gentle major key.
  const notes=[74,78,81,83,81,78,76,74,73,76,79,81,78,76,74,71,74,78,81,85,83,81,78,74];
  for(let i=0;i<notes.length;i++){let t=a+i*.49;this.note(notes[i],t,.071,1.65);this.note(notes[i]+12,t,.010,1.05);if(i%6===0)this.note(notes[i]-24,t,.035,2.65,'triangle')}
 }
 sparkle(){if(!this.enabled)return;let t=this.context.currentTime+.02;[74,78,81,86,90].forEach((n,i)=>this.note(n,t+i*.095,.061,1.9))}
 finale(){if(!this.enabled)return;let t=this.context.currentTime+.04;[50,57,62,66,69,74,78,81,86].forEach((n,i)=>this.note(n,t+i*.12,.052,3.0))}
}
