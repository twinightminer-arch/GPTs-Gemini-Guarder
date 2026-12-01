function installSelectionMenu() {
  const KEY='gpt-gemini-guarder-selection';
  window.__gptGuarderSelectionCleanup?.();
  document.getElementById(KEY)?.remove();
  const host=document.createElement('div'); host.id=KEY;
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=`<style>
    :host{all:initial}.menu{position:fixed;z-index:2147483600;display:flex;gap:6px;padding:6px;border:1px solid #ffffff70;border-radius:14px;background:#17233cf2;box-shadow:0 14px 40px #0005;backdrop-filter:blur(18px);font:13px 'Microsoft YaHei UI',system-ui;color:#fff}
    .menu[hidden]{display:none}.menu button{border:0;border-radius:9px;padding:9px 12px;background:#ffffff20;color:#fff;cursor:pointer;white-space:nowrap}.menu button:hover{background:#8b73e0}.menu button.primary{background:linear-gradient(125deg,#366fe8,#8d5bdb)}
    .message{position:fixed;z-index:2147483601;right:20px;bottom:86px;max-width:350px;border-radius:10px;padding:9px 13px;background:#17233cf2;color:#fff;font:13px system-ui}.message[hidden]{display:none}
  </style><div class="menu" hidden><button class="primary" data-action="translate">✦ 划词翻译</button><button data-action="save">＋ 加入生词本</button><button data-action="copy">复制</button><button data-action="quote">引用</button><button data-action="new-chat">添加到新对话</button><button data-action="google">Google 搜索</button></div><div class="message" hidden></div>`;
  const menu=shadow.querySelector('.menu'), message=shadow.querySelector('.message');
  let selected='',nextId=500000000;
  const pending=new Map();
  const previous=window.__gptDaddyControlResponse;
  const abort=new AbortController();
  const responder=(id,value,error)=>{
    const slot=pending.get(id);
    if(!slot){previous?.(id,value,error);return}
    pending.delete(id);clearTimeout(slot.timer);
    if(error)slot.reject(new Error(error));else slot.resolve(value);
  };
  window.__gptGuarderSelectionCleanup=()=>{abort.abort();host.remove();if(window.__gptDaddyControlResponse===responder)window.__gptDaddyControlResponse=previous;delete window.__gptGuarderSelectionCleanup};
  window.__gptDaddyControlResponse=responder;
  function request(action,payload) {
    return new Promise((resolve,reject)=>{
      if(typeof window.__gptDaddyDesktopControl!=='function'){reject(new Error('本地控制通道未连接'));return}
      const id=nextId++;
      const timer=setTimeout(()=>{pending.delete(id);reject(new Error('操作超时'))},30000);
      pending.set(id,{resolve,reject,timer});
      window.__gptDaddyDesktopControl(JSON.stringify({id,action,payload}));
    });
  }
  function notice(text){message.textContent=text;message.hidden=false;setTimeout(()=>message.hidden=true,4500)}
  function show(x,y,text){
    selected=text;if(!selected){menu.hidden=true;return}
    menu.hidden=false;menu.style.left=Math.max(8,Math.min(window.innerWidth-menu.offsetWidth-8,x))+'px';
    menu.style.top=Math.max(8,Math.min(window.innerHeight-menu.offsetHeight-8,y))+'px';
  }
  const composerSelector='[data-codex-composer="true"][contenteditable="true"]';
  function composer() {
    const visible=[...document.querySelectorAll(composerSelector)].filter(node=>node.getClientRects().length);
    return visible.length===1 ? visible[0] : null;
  }

  function hasDraft(editor) {
    const shell=editor.closest('[class*="ComposerLayoutRoot"]') || editor.parentElement;
    return Boolean(editor.textContent.trim() || editor.querySelector('img,video,[contenteditable="false"]') ||
      shell?.querySelector('[data-attachment-id],[data-testid*="attachment"],[aria-label="Send message"]:enabled'));
  }

  function insert(editor,text) {
    editor.focus();
    const selection=window.getSelection();
    if(!selection) throw new Error('无法定位输入框');
    const range=document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
    if(!document.execCommand('insertText',false,text)) throw new Error('无法写入草稿，请复制后手动粘贴');
  }

  const newChatLabels=new Set(['New chat','New thread','新建聊天','新建对话','新增聊天','新增對話','新對話','新聊天']);
  let openingChat=false;
  async function addToNewChat(text) {
    if(openingChat) return;
    const current=composer();
    if(!current || hasDraft(current)) throw new Error('请先处理当前草稿，再添加到新对话');
    const controls=[...document.querySelectorAll('button,a,[role="button"]')].filter(node=>
      node.getClientRects().length && !node.matches(':disabled,[aria-disabled="true"]') &&
      [node.getAttribute('aria-label'),node.getAttribute('title'),node.textContent.trim()].some(label=>newChatLabels.has(label)));
    if(controls.length!==1) throw new Error('找不到唯一的新对话入口，请复制后手动添加');
    openingChat=true;
    const interaction=new AbortController();
    const cancel=()=>interaction.abort();
    try {
      document.addEventListener('pointerdown',cancel,{capture:true,signal:interaction.signal});
      document.addEventListener('keydown',cancel,{capture:true,signal:interaction.signal});
      controls[0].click();
      for(let attempt=0;attempt<25;attempt++){
        if(abort.signal.aborted || interaction.signal.aborted) return;
        const next=composer();
        if(next && next!==current && !current.isConnected){
          if(hasDraft(next)) throw new Error('新输入框已有草稿，请手动添加');
          insert(next,text);
          notice('已添加到新对话草稿');
          return;
        }
        await new Promise(resolve=>setTimeout(resolve,80));
      }
      throw new Error('无法确认新对话输入框，请复制后手动添加');
    } finally {
      interaction.abort();
      openingChat=false;
    }
  }

  menu.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault()});
  document.addEventListener('mouseup',e=>{
    if(e.composedPath().includes(host))return;
    const text=window.getSelection()?.toString();
    if(text?.trim()) setTimeout(()=>show(e.clientX+8,e.clientY+8,text),40); else menu.hidden=true;
  },{capture:true,signal:abort.signal});
  document.addEventListener('contextmenu',e=>{
    const text=window.getSelection()?.toString();
    if(!text?.trim() || e.composedPath().includes(host))return;
    e.preventDefault();show(e.clientX,e.clientY,text);
  },{capture:true,signal:abort.signal});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.hidden=true},{capture:true,signal:abort.signal});
  shadow.querySelectorAll('button').forEach(button=>button.addEventListener('click',async()=>{
    const action=button.dataset.action,text=selected;menu.hidden=true;
    try{
      if(action==='translate'){await request('translateSelection',{text:text.trim().slice(0,1500)});notice('翻译请求已发送到当前对话');}
      if(action==='save'){const saved=await request('vocabSave',{text:text.trim().slice(0,1500)});notice('已加入本地生词本：'+saved.source_text);}
      if(action==='copy'){await navigator.clipboard.writeText(text);notice('已复制');}
      if(action==='quote'){
        const editor=composer();
        if(!editor) throw new Error('找不到当前输入框');
        const quote=text.replace(/\r\n?/g,'\n').split('\n').map(line=>'> '+line).join('\n');
        insert(editor,(editor.textContent.trim() ? '\n\n' : '')+quote+'\n\n');
        notice('已引用到当前草稿');
      }
      if(action==='new-chat') await addToNewChat(text);
      if(action==='google')window.open('https://www.google.com/search?q='+encodeURIComponent(text.trim().slice(0,1500)),'_blank','noopener');
    }catch(error){notice(error.message)}
  }));
  document.body.append(host);
  return true;
}
export function buildSelectionScript(){return `(${installSelectionMenu.toString()})()`}
