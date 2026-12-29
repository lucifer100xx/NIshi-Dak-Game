import assert from 'node:assert/strict';
import {test} from 'node:test';
import {InputManager} from '../src/game/InputManager.ts';

// Real InputManager entry points; EventTarget models the keyboard/blur DOM boundary.
test('mobile context and lantern actions are independent one-shot input edges; C has its own shelter edge',()=>{
 const win=new EventTarget(),doc=new EventTarget();
 Object.assign(globalThis,{window:win,document:doc});
 const input=new InputManager();
 try {
  input.triggerTouchAction('interact');input.triggerTouchAction('lantern');
  let sample=input.sample(.016);
  assert(sample.interactJustPressed);assert(sample.lanternJustPressed);assert(!sample.hideJustPressed);
  input.endFrame();sample=input.sample(.016);
  assert(!sample.interactJustPressed&&!sample.lanternJustPressed);
  input.triggerTouchAction('hide');sample=input.sample(.016);
  assert(sample.hideJustPressed&&!sample.crouch&&!sample.interactJustPressed);
  input.endFrame();assert(!input.sample(.016).hideJustPressed);
  input.touchCrouch=true;sample=input.sample(.016);
  assert(sample.crouch&&!sample.hideJustPressed);
  const key=(type:string,code:string)=>Object.assign(new Event(type,{cancelable:true}),{code});
  win.dispatchEvent(key('keydown','KeyC'));sample=input.sample(.016);
  assert(sample.crouch&&sample.hideJustPressed&&!sample.interactJustPressed);
  input.endFrame();win.dispatchEvent(key('keydown','KeyC'));sample=input.sample(.016);
  assert(sample.crouch&&!sample.hideJustPressed,'held C must not retrigger hiding');
  win.dispatchEvent(key('keyup','KeyC'));win.dispatchEvent(key('keydown','KeyC'));
  assert(input.sample(.016).hideJustPressed);
  input.endFrame();input.triggerTouchAction('distraction');assert(input.sample(.016).distractionJustPressed);
  input.endFrame();assert(!input.sample(.016).distractionJustPressed);
  win.dispatchEvent(key('keydown','KeyG'));assert(input.sample(.016).distractionJustPressed);
  input.endFrame();win.dispatchEvent(key('keydown','KeyG'));assert(!input.sample(.016).distractionJustPressed);
  input.touchMoveX=1;input.touchRun=true;input.touchPeekDir=1;
  win.dispatchEvent(new Event('blur'));sample=input.sample(.016);
  assert.equal(sample.moveX,0);assert(!sample.run&&!sample.crouch&&!sample.hideJustPressed);assert.equal(sample.peekDir,0);
 } finally {input.dispose();Reflect.deleteProperty(globalThis,'window');Reflect.deleteProperty(globalThis,'document');}
});
