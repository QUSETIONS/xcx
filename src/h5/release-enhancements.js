// 线上 H5 增强（原为 2026-11-09 热补丁 /assets/ui-bp-20261109-r3.js，2026-11-15 并回源码）。
// 功能：需求对话 / 私聊的回车发送与自动跟随滚动；资料库「提交 BP」与后台「BP 收件箱」。
// 仍是基于 DOM 的增强，行为与线上一致；后续应改写为 Vue 组件。
const navigateTo = (options) => uni.navigateTo(options)
const route=()=>location.hash.split('?')[0]
const visible=(selector)=>[...document.querySelectorAll(selector)].find(x=>x.getClientRects().length)
function chat(){
 if(route()==='#/pages/agent/index')return {root:visible('.agent-page.brief-page'),scroll:'.message-scroll',content:'.conversation',field:'.composer-input textarea',send:'.send-button'}
 if(route()==='#/pages/chat/index')return {root:visible('.chat-page'),scroll:'.msg-scroll',content:'.msg-list',field:'.msg-input input',send:'.send-btn'}
}
function sendButton(c){return c?.root?.querySelector(c.send)}
document.addEventListener('keydown',event=>{
 const c=chat(),target=event.target
 if(event.key!=='Enter'||event.shiftKey||event.ctrlKey||event.metaKey||event.altKey||event.repeat||
   event.isComposing||event.keyCode===229||!c?.root?.contains(target)||!target.matches?.(c.field))return
 const button=sendButton(c)
 if(!button||!button.classList.contains('active')||button.classList.contains('disabled')||button.disabled)return
 event.preventDefault();event.stopImmediatePropagation();button.click()
},true)
let activeScroll
function bindScroll(c){
 const box=c?.root?.querySelector(c.scroll), content=c?.root?.querySelector(c.content)
 const scroller=box&&[box,...box.querySelectorAll('.uni-scroll-view')].find(e=>/auto|scroll/.test(getComputedStyle(e).overflowY))
 if(activeScroll?.content===content&&activeScroll?.scroller===scroller)return
 activeScroll?.clean();activeScroll=null
 if(!scroller||!content)return
 let following=true,frame,gestureUntil=0
 const tail=()=>{if(!following)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(following)scroller.scrollTop=scroller.scrollHeight})}
 const gesture=e=>{gestureUntil=performance.now()+800;if(e.type==='wheel'&&e.deltaY<0)following=false}
 const update=()=>{
  const near=scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight<96
  if(performance.now()<gestureUntil)following=near
  else if(following&&!near)tail()
 }
 const onSend=e=>{
  if(!e.target.closest(c.send))return
  gestureUntil=0;following=true;tail()
  const field=c.root.querySelector(c.field), value=field?.value
  const messageCount=content.querySelectorAll('.message-row.user,.msg-row.self,.bubble.user').length
  requestAnimationFrame(()=>{
   if(!value||!field?.isConnected||field.value!==value)return
   const now=content.querySelectorAll('.message-row.user,.msg-row.self,.bubble.user').length
   if(now<=messageCount&&!sendButton(c)?.classList.contains('disabled'))return
   field.value='';field.dispatchEvent(new Event('input',{bubbles:true}))
  })
 }
 scroller.addEventListener('scroll',update,{passive:true});c.root.addEventListener('click',onSend,true)
 for(const type of ['wheel','touchmove','pointerdown'])scroller.addEventListener(type,gesture,{passive:true})
 const obs=new ResizeObserver(tail);obs.observe(content)
 const changes=new MutationObserver(tail);changes.observe(content,{subtree:true,childList:true,characterData:true})
 activeScroll={content,scroller,clean(){obs.disconnect();changes.disconnect();scroller.removeEventListener('scroll',update);for(const type of ['wheel','touchmove','pointerdown'])scroller.removeEventListener(type,gesture);c.root.removeEventListener('click',onSend,true);cancelAnimationFrame(frame)}}
 tail()
}
function token(){
 try{const u=JSON.parse(localStorage.getItem('user')||localStorage.getItem('user_store')||'{}');return u.token||u.access_token||''}catch{return ''}
}
async function api(path,body){
 const t=token()
 if(!t)throw Error('请先登录后再提交或查看 BP。')
 const h={Authorization:'Bearer '+t}
 if(body&&!(body instanceof FormData))h['Content-Type']='application/json'
 const r=await fetch('/api'+path,{headers:h,method:body?'POST':'GET',...(body?{body:body instanceof FormData?body:JSON.stringify(body)}:{})})
 if(r.status===401)throw Object.assign(Error('登录已过期，请重新登录。'),{status:401})
 let p
 try{p=await r.json()}catch{throw Error('请求暂时失败，请稍后再试。')}
 if(!r.ok||p.code!==0)throw Error(p.message||'请求暂时失败，请稍后再试。')
 return p.data
}
async function download(p){
 const r=await fetch('/api/resource/bp/'+encodeURIComponent(p.id)+'/file',{headers:{Authorization:'Bearer '+token()}})
 if(!r.ok)throw Error('文件下载失败或当前账号没有权限。')
 const url=URL.createObjectURL(await r.blob()),a=document.createElement('a');a.href=url;a.download=p.file_name||'BP';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
const bpIntentKey='mm:resource-bp:return:v1'
function setBpIntent(){try{sessionStorage.setItem(bpIntentKey,String(Date.now()))}catch{}}
function consumeBpIntent(){
 try{const at=Number(sessionStorage.getItem(bpIntentKey));sessionStorage.removeItem(bpIntentKey);return at>0&&Date.now()-at>=0&&Date.now()-at<30*60*1000}catch{return false}
}
function startBpLogin(){
 setBpIntent()
 navigateTo({url:'/pages/user/login'})
}
function installBp(header,review){
 if(!header||header.parentElement.querySelector('.mm-release-bp'))return
 const host=document.createElement('section')
 host.className='mm-release-bp'
 host.innerHTML=review?'<button type="button" data-open>BP 收件箱</button><div data-panel hidden><p role="status"></p><ul></ul></div>':
 '<button type="button" data-open>提交 BP</button><div data-panel hidden><strong>提交商业计划书</strong><p>仅你和有权限的审核人员可见。支持 PDF、PPT、PPTX，单个不超过 15 MB。</p><form><label>项目名称<input required maxlength="80" name="title"></label><label>选择 BP 文件<input required type="file" accept=".pdf,.ppt,.pptx" name="file"></label><button type="submit">确认提交</button></form><p role="status"></p><strong>我的提交</strong><ul></ul></div>'
 header.after(host)
 const panel=host.querySelector('[data-panel]'),msg=host.querySelector('[role=status]'),list=host.querySelector('ul')
 const openButton=host.querySelector('[data-open]')
 const guest=()=>!review&&!token()
 const label=()=>{const title=review?'BP 收件箱':guest()?'登录后提交 BP':panel.hidden?'提交 BP':'收起 BP 提交';if(openButton.textContent!==title)openButton.textContent=title;openButton.setAttribute('aria-expanded',String(!panel.hidden))}
 let lastFile,lastId,checking=false,expired=false
 label()
 async function reload(){
  const data=await api('/resource/bp/'+(review?'review':'mine'))
  list.replaceChildren()
  for(const p of data.list||[]){
   const li=document.createElement('li'),a=document.createElement('button')
   a.textContent='下载 '+(p.file_name||'BP');a.type='button'
   a.onclick=()=>download(p).catch(e=>{msg.textContent=e.message})
   li.append(document.createTextNode(p.title+' · '),a);list.append(li)
  }
 }
 async function openPanel(){
  if(checking)return
  checking=true
  msg.textContent=''
  try{await reload();panel.hidden=false;label()}
  catch(e){
   if(!review&&e.status===401){expired=true;panel.hidden=true;openButton.textContent='重新登录后提交 BP';openButton.setAttribute('aria-expanded','false')}
   else{panel.hidden=false;label();msg.textContent=e.message}
  }finally{checking=false}
 }
 openButton.onclick=()=>{
  if(guest()||expired){startBpLogin();return}
  if(!panel.hidden){panel.hidden=true;label();return}
  void openPanel()
 }
 host.resumeBp=()=>{if(!review&&!guest()&&!expired&&consumeBpIntent())void openPanel()}
 host.resumeBp()
 const form=host.querySelector('form')
 if(form)form.onsubmit=async e=>{
  e.preventDefault()
  const f=form.elements.file.files[0],title=form.elements.title.value.trim(),b=form.querySelector('[type=submit]')
  if(b.disabled)return
  if(!title||!f||!(/\.(pdf|ppt|pptx)$/i.test(f.name))||f.size<=0||f.size>15*1024*1024){msg.textContent='请填写项目名称，并选择 15 MB 以内的 PDF、PPT 或 PPTX。';return}
  b.disabled=true;msg.textContent='正在提交…'
  try{
   if(f!==lastFile||!lastId){const data=new FormData();data.append('file',f);const x=await api('/attachments/upload',data);lastFile=f;lastId=x.id}
   await api('/resource/bp/submit',{title,attachment_id:lastId})
   form.reset();lastFile=null;lastId=null;msg.textContent='BP 已提交，未公开发布。'
   try{await reload()}catch{msg.textContent+=' 列表暂未刷新，可重新展开查看。'}
  }catch(e){msg.textContent=e.message}finally{b.disabled=false}
 }
}
let scheduled=false
function render(){
 scheduled=false
 const c=chat();bindScroll(c)
 const hash=route(),review=hash==='#/pages/admin/resource-manage'
 if(hash==='#/pages/resource/list'||review){
  const headers=[...document.querySelectorAll('.page .header')]
  const header=headers.find(e=>e.getClientRects().length&&e.textContent.includes(review?'资料管理':'资料库'))
  installBp(header,review)
  header?.parentElement?.querySelector('.mm-release-bp')?.resumeBp?.()
 }
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(render)}}
new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true})
window.addEventListener('hashchange',schedule)
schedule()
