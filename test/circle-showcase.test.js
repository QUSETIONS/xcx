import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import Showcase from '@/components/CircleMotionShowcase.vue'
let wrappers=[], media, observerCallback, disconnected, raf, cancelled, visibility, preference
const render=props=>{const w=mount(Showcase,{props});wrappers.push(w);return w}
beforeEach(()=>{
 raf=[];cancelled=vi.fn();disconnected=vi.fn();visibility='visible';preference=null
 media={matches:false,addEventListener:vi.fn((event,fn)=>{preference=fn}),removeEventListener:vi.fn()}
 vi.spyOn(window,'matchMedia').mockReturnValue(media)
 vi.stubGlobal('IntersectionObserver',class {constructor(cb){observerCallback=cb} observe(){} disconnect(){disconnected()}})
 vi.spyOn(window,'requestAnimationFrame').mockImplementation(fn=>{raf.push(fn);return raf.length})
 vi.spyOn(window,'cancelAnimationFrame').mockImplementation(cancelled)
 vi.spyOn(document,'visibilityState','get').mockImplementation(()=>visibility)
})
afterEach(()=>{wrappers.splice(0).forEach(w=>w.unmount());vi.restoreAllMocks();vi.unstubAllGlobals()})
describe('member spectacle: visual-only and lifecycle bounded',()=>{
 it('首屏显式说明展示性质，不假称已认证或升级',()=>{const w=render({tier:'diamond',label:'钻石会员'});expect(w.text()).toContain('钻石会员 · 视觉预览');expect(w.text()).toContain('实际身份以下方账户为准');expect(w.text()).not.toContain('已认证');expect(w.find('.showcase-scene').attributes('aria-hidden')).toBe('true')})
 it('点击可重新启动，始终仅保留一个舞台，无对外身份事件',async()=>{const w=render({});for(let i=0;i<12;i++)await w.find('.replay-control').trigger('tap');expect(w.attributes('data-replay')).toBe('12');expect(w.findAll('.showcase-scene')).toHaveLength(1);expect(Object.keys(w.emitted()).filter(x=>!['tap','click'].includes(x))).toEqual([])})
 it('暂停与继续有明确状态',async()=>{const w=render({});await w.find('.motion-toggle').trigger('tap');expect(w.attributes('data-active')).toBe('false');expect(w.find('.motion-toggle').text()).toBe('继续动效');await w.find('.motion-toggle').trigger('tap');expect(w.attributes('data-active')).toBe('true')})
 it('手动暂停后点击重播，明确重新开始',async()=>{const w=render({});await w.find('.motion-toggle').trigger('tap');await w.find('.replay-control').trigger('tap');expect(w.attributes('data-active')).toBe('true');expect(w.attributes('data-replay')).toBe('1')})
 it('系统减少动态效果时静态展示且不重播',async()=>{media.matches=true;const w=render({});await nextTick();expect(w.attributes('data-active')).toBe('false');expect(w.text()).toContain('静态展示');expect(w.find('.replay-control').attributes('disabled')).toBeDefined();await w.find('.replay-control').trigger('tap');expect(w.attributes('data-replay')).toBe('0')})
 it('运行中尊重系统偏好变化',async()=>{const w=render({});preference({matches:true});await nextTick();expect(w.attributes('data-active')).toBe('false');preference({matches:false});await nextTick();expect(w.attributes('data-active')).toBe('true')})
 it('移出视口后暂停，返回后恢复；不覆盖手动暂停',async()=>{const w=render({});observerCallback([{isIntersecting:false}]);await nextTick();expect(w.attributes('data-active')).toBe('false');observerCallback([{isIntersecting:true}]);await nextTick();expect(w.attributes('data-active')).toBe('true');await w.find('.motion-toggle').trigger('tap');observerCallback([{isIntersecting:false}]);observerCallback([{isIntersecting:true}]);await nextTick();expect(w.attributes('data-active')).toBe('false')})
 it('页面隐藏暂停，重新可见恢复',async()=>{const w=render({});visibility='hidden';document.dispatchEvent(new Event('visibilitychange'));await nextTick();expect(w.attributes('data-active')).toBe('false');visibility='visible';document.dispatchEvent(new Event('visibilitychange'));await nextTick();expect(w.attributes('data-active')).toBe('true')})
 it('指针角度有上限，多个事件只排一个帧任务',async()=>{const w=render({});w.find('.showcase-interaction').element.getBoundingClientRect=()=>({left:0,top:0,width:200,height:100});await w.find('.showcase-interaction').trigger('mousemove',{clientX:500,clientY:-500});await w.find('.showcase-interaction').trigger('mousemove',{clientX:999,clientY:-999});expect(raf).toHaveLength(1);raf[0]();await nextTick();expect(w.find('.showcase-scene').attributes('style')).toContain('--tilt-y: 12.00deg');expect(w.find('.showcase-scene').attributes('style')).toContain('--tilt-x: 7.00deg');await w.find('.showcase-interaction').trigger('mouseleave');expect(w.find('.showcase-scene').attributes('style')||'').not.toContain('--tilt-y')})
 it('卸载清理观察器、系统监听和未完成帧',async()=>{const w=render({});w.find('.showcase-interaction').element.getBoundingClientRect=()=>({left:0,top:0,width:200,height:100});await w.find('.showcase-interaction').trigger('mousemove',{clientX:20,clientY:20});w.unmount();expect(disconnected).toHaveBeenCalled();expect(media.removeEventListener).toHaveBeenCalledWith('change',expect.any(Function));expect(cancelled).toHaveBeenCalled();raf[0]();expect(w.emitted('upgrade')).toBeUndefined()})
})
