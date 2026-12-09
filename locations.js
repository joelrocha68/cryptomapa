// CryptoCheck v5.2 — gestão completa de exchanges, wallets e outros locais.
let ccLocationSearch="";
let ccLocationFilter="active";

function ccNormalizeLocationText(v){return String(v||"").trim().toLocaleLowerCase("pt-BR").replace(/\s+/g," ")}
function ccLocationBalances(l){return state.balances.filter(b=>b.locationId===l.id&&state.assets.some(a=>a.id===b.assetId&&!a.archived))}
function ccLocationAssets(l){
  const grouped=new Map();
  ccLocationBalances(l).forEach(b=>{
    const a=state.assets.find(x=>x.id===b.assetId&&!x.archived); if(!a)return;
    const cur=grouped.get(a.id)||{a,qty:0,value:0};
    cur.qty+=Number(b.qty||0); cur.value+=Number(b.qty||0)*priceOf(a); grouped.set(a.id,cur);
  });
  return [...grouped.values()].sort((a,b)=>b.value-a.value);
}
function ccLocationValue(l){return ccLocationAssets(l).reduce((s,x)=>s+x.value,0)}
function ccLocationLastCheck(l){const times=ccLocationBalances(l).map(b=>Number(b.checkedAt||0)).filter(Boolean);return times.length?Math.max(...times):0}
function ccLocationIsStaleBalance(b){
  if(!b.checkedAt)return true;
  const days=Number(state.settings?.staleDays||30);
  return (now()-Number(b.checkedAt))>days*86400000||!["confirmed","address"].includes(b.proof);
}
function ccLocationStatus(l){
  const bs=ccLocationBalances(l);
  if(l.archived)return {cls:"muted",text:"Arquivado"};
  if(l.status==="closed")return {cls:"bad",text:"Encerrado"};
  if(l.status==="restricted")return {cls:"warn",text:"Acesso restrito"};
  if(l.status==="unknown")return {cls:"warn",text:"Status desconhecido"};
  if(!bs.length)return {cls:"muted",text:"Sem saldo cadastrado"};
  if(bs.some(ccLocationIsStaleBalance))return {cls:"warn",text:"Precisa conferir"};
  return {cls:"ok",text:"Conferido"};
}
function ccVisibleLocations(){
  const q=ccNormalizeLocationText(ccLocationSearch);
  return state.locations.filter(l=>{
    if(l.systemKey==="unknown-location"&&!ccLocationBalances(l).length)return false;
    if(ccLocationFilter==="archived"&&!l.archived)return false;
    if(ccLocationFilter==="empty"&&(l.archived||ccLocationBalances(l).length))return false;
    if(ccLocationFilter==="with-balance"&&(l.archived||!ccLocationBalances(l).length))return false;
    if(ccLocationFilter==="active"&&l.archived)return false;
    if(q&&!ccNormalizeLocationText([l.name,l.account,l.type,l.notes].join(" ")).includes(q))return false;
    return true;
  });
}
function ccLocationCard(l){
  const assets=ccLocationAssets(l),value=assets.reduce((s,x)=>s+x.value,0),last=ccLocationLastCheck(l),st=ccLocationStatus(l);
  const rows=assets.length?assets.map(x=>`<div class="location-asset-row"><strong>${esc(x.a.symbol)} • ${fmtQty(x.qty)}</strong><span>${priceOf(x.a)?fmtUSD(x.value):"Sem preço"}</span></div>`).join(""):`<div class="notice">Nenhum ativo encontrado neste local.</div>`;
  return `<div class="manage-location ${l.archived?"archived":""}">
    <div class="manage-location-top">
      <div class="manage-location-icon">${locationIcon(l.type)}</div>
      <div><h4>${esc(l.name)}${l.account?` <span style="color:var(--muted);font-weight:600">• ${esc(l.account)}</span>`:""}</h4><div class="manage-location-sub">${esc(l.type)} • ${assets.length} ativo(s)</div></div>
      <div class="manage-location-value"><strong>${fmtUSD(value)}</strong><span>${assets.length?"valor localizado":"sem saldo"}</span></div>
    </div>
    <div class="manage-location-meta">
      <span class="location-status ${st.cls}">${esc(st.text)}</span>
      <span class="tag muted">Última conferência: ${last?fmtDate(last):"Nunca"}</span>
    </div>
    <div class="location-assets-list">${rows}</div>
    <div class="location-actions">
      ${l.archived?"":`<button class="btn primary" onclick="ccAddAssetToLocation('${l.id}')">+ Adicionar ativo aqui</button><button class="btn" onclick="ccCheckLocation('${l.id}')">✓ Conferir local</button>`}
      <button class="btn" onclick="editLocation('${l.id}')">Editar</button>
      <button class="btn ghost" onclick="ccToggleLocationArchive('${l.id}')">${l.archived?"Restaurar":"Arquivar"}</button>
      ${assets.length?"":`<button class="btn danger" onclick="removeLocation('${l.id}')">Excluir</button>`}
    </div>
  </div>`;
}
function ccRenderLocationSummary(){
  const box=$("locationSummary"); if(!box)return;
  const active=state.locations.filter(l=>!l.archived&&l.systemKey!=="unknown-location");
  const withBalance=active.filter(l=>ccLocationBalances(l).length).length;
  const empty=active.filter(l=>!ccLocationBalances(l).length).length;
  const archived=state.locations.filter(l=>l.archived).length;
  box.innerHTML=`
    <div class="mini-stat"><span>Cadastrados</span><strong>${active.length}</strong></div>
    <div class="mini-stat ok"><span>Com saldo</span><strong>${withBalance}</strong></div>
    <div class="mini-stat"><span>Sem saldo</span><strong>${empty}</strong></div>
    <div class="mini-stat"><span>Arquivados</span><strong>${archived}</strong></div>`;
}
function ccRenderLocationsPage(){
  ccRenderLocationSummary();
  const list=$("locationList"); if(!list)return;
  const visible=ccVisibleLocations();
  const withBalance=visible.filter(l=>!l.archived&&ccLocationBalances(l).length);
  const empty=visible.filter(l=>!l.archived&&!ccLocationBalances(l).length);
  const archived=visible.filter(l=>l.archived);
  const sections=[];
  if(withBalance.length)sections.push(`<div class="location-section"><div class="location-section-head"><h3>Com saldo</h3><span>${withBalance.length} local(is)</span></div><div class="location-manage-list">${withBalance.map(ccLocationCard).join("")}</div></div>`);
  if(empty.length)sections.push(`<div class="location-section"><div class="location-section-head"><h3>Sem ativos atualmente</h3><span>${empty.length} local(is)</span></div><div class="location-manage-list">${empty.map(ccLocationCard).join("")}</div></div>`);
  if(archived.length)sections.push(`<div class="location-section"><div class="location-section-head"><h3>Arquivados</h3><span>${archived.length} local(is)</span></div><div class="location-manage-list">${archived.map(ccLocationCard).join("")}</div></div>`);
  list.innerHTML=sections.join("")||'<div class="empty"><strong>Nenhum local nesta visão</strong>Altere o filtro ou adicione uma exchange/carteira.</div>';
  if(typeof ccApplyPrivacy==="function")ccApplyPrivacy();
}
renderLocations=ccRenderLocationsPage;

function ccUpdateLocationsShortcut(){
  const el=$("mapAllLocationsShortcut"); if(!el)return;
  const count=state.locations.filter(l=>!l.archived&&l.systemKey!=="unknown-location").length;
  const empty=state.locations.filter(l=>!l.archived&&l.systemKey!=="unknown-location"&&!ccLocationBalances(l).length).length;
  el.querySelector("strong").textContent=`Todos os locais • ${count}`;
  el.querySelector("span").textContent=empty?`${empty} sem saldo • veja exchanges e carteiras cadastradas`:"Veja todas as exchanges e carteiras cadastradas";
}

function ccToggleLocationArchive(id){
  const l=locationById(id); if(!l)return;
  if(typeof ccAutoBackup==="function")ccAutoBackup(`${l.archived?"Antes de restaurar":"Antes de arquivar"} local ${l.name}`);
  l.archived=!l.archived;
  save();
}
window.ccToggleLocationArchive=ccToggleLocationArchive;

function ccSetupLocationArchiveField(){
  const form=$("locationForm"); if(!form||$("lArchived"))return;
  const grid=form.querySelector(".form-grid");
  const div=document.createElement("div"); div.className="full";
  div.innerHTML='<div class="field-check"><input id="lArchived" type="checkbox"><label for="lArchived">Arquivar este local <span style="color:var(--muted);font-weight:500">(não aparece no Mapa nem na conferência normal)</span></label></div>';
  grid.appendChild(div);
}
ccSetupLocationArchiveField();

const ccOriginalEditLocation=editLocation;
editLocation=function(id){
  ccOriginalEditLocation(id);
  const l=locationById(id); if($("lArchived"))$("lArchived").checked=!!l?.archived;
};
window.editLocation=editLocation;

$("newLocationBtn").addEventListener("click",()=>{setTimeout(()=>{if($("lArchived"))$("lArchived").checked=false},0)});

$("locationForm").onsubmit=e=>{
  e.preventDefault();
  const id=$("locationId").value||uid();
  const name=$("lName").value.trim(),account=$("lAccount").value.trim();
  const key=ccNormalizeLocationText(name)+"|"+ccNormalizeLocationText(account);
  const duplicate=state.locations.find(l=>l.id!==id&&(ccNormalizeLocationText(l.name)+"|"+ccNormalizeLocationText(l.account))===key);
  if(duplicate){
    if(confirm(`${duplicate.name}${duplicate.account?` • ${duplicate.account}`:""} já está cadastrado. Abrir o local existente?`)){
      editLocation(duplicate.id);
    }
    return;
  }
  const old=state.locations.find(x=>x.id===id)||{};
  const l={...old,id,name,type:$("lType").value,status:$("lStatus").value,account,notes:$("lNotes").value.trim(),archived:!!$("lArchived")?.checked};
  const i=state.locations.findIndex(x=>x.id===id);
  if(i>=0)state.locations[i]=l; else state.locations.push(l);
  closeModal("locationModal"); save();
};

function ccSetupLocationFilters(){
  $("locationSearch")?.addEventListener("input",e=>{ccLocationSearch=e.target.value;ccRenderLocationsPage()});
  $("locationFilter")?.addEventListener("change",e=>{ccLocationFilter=e.target.value;ccRenderLocationsPage()});
}
ccSetupLocationFilters();

function ccSetupLocationAssetModal(){
  if($("locationAssetModal"))return;
  const modal=document.createElement("div");modal.className="modal";modal.id="locationAssetModal";
  modal.innerHTML=`<div class="modal-card">
    <div class="modal-head"><h3>Adicionar ativo neste local</h3><button class="x" type="button" onclick="closeModal('locationAssetModal')">×</button></div>
    <form id="locationAssetForm">
      <input type="hidden" id="laLocationId">
      <div class="form-grid">
        <div class="full"><label>Ativo</label><select id="laAsset"><option value="__new__">+ Cadastrar novo ativo</option></select></div>
        <div class="full location-new-fields" id="laNewFields">
          <div><label>Ticker *</label><input id="laSymbol" list="ccCoinCatalog" placeholder="BTC"></div>
          <div><label>Nome</label><input id="laName" placeholder="Bitcoin"></div>
          <div><label>Quantidade registrada</label><input id="laExpected" type="number" min="0" step="any" placeholder="Quantidade que deveria ter"></div>
          <div><label>Fonte</label><select id="laSource"><option>CoinMarketCap</option><option>Planilha</option><option>Anotação antiga</option><option>Exchange</option><option>Wallet</option><option>Outro</option></select></div>
        </div>
        <div><label>Quantidade encontrada neste local *</label><input id="laQty" type="number" min="0" step="any" required></div>
        <div><label>Prova</label><select id="laProof"><option value="confirmed">🟢 Confirmado agora</option><option value="address">🔵 Endereço verificado</option><option value="old">🟡 Registro antigo</option><option value="unchecked">🟠 Não conferido</option><option value="inaccessible">🔴 Inacessível</option></select></div>
      </div>
      <div class="location-modal-note">Se o ativo já estiver cadastrado, escolha na lista. O CryptoCheck não cria outro ticker igual.</div>
      <div class="actions" style="margin-top:12px"><button class="btn primary" type="submit">Salvar neste local</button><button class="btn ghost" type="button" onclick="closeModal('locationAssetModal')">Cancelar</button></div>
    </form>
  </div>`;
  document.body.appendChild(modal);
  modal.addEventListener("click",e=>{if(e.target===modal)closeModal("locationAssetModal")});
  $("laAsset").addEventListener("change",()=>{$("laNewFields").classList.toggle("hidden",$("laAsset").value!=="__new__")});
  $("laSymbol").addEventListener("blur",()=>{
    const hit=typeof ccFindCoin==="function"?ccFindCoin($("laSymbol").value):null;
    if(hit&&(!$("laName").value.trim()))$("laName").value=hit[1];
  });
  $("locationAssetForm").onsubmit=e=>{
    e.preventDefault();
    const locationId=$("laLocationId").value;
    let assetId=$("laAsset").value;
    const qty=Number($("laQty").value||0),proof=$("laProof").value;
    if(assetId==="__new__"){
      const symbol=$("laSymbol").value.trim().toUpperCase();
      if(!symbol)return alert("Informe o ticker do ativo.");
      const existing=state.assets.find(a=>String(a.symbol).toUpperCase()===symbol&&!a.archived);
      if(existing)assetId=existing.id;
      else{
        const hit=typeof ccFindCoin==="function"?ccFindCoin(symbol):null;
        const expected=Number($("laExpected").value||qty);
        const a={id:uid(),symbol,name:$("laName").value.trim()||hit?.[1]||"",expectedQty:expected,source:$("laSource").value,coinId:hit?.[2]||KNOWN[symbol]||"",manualPrice:0,explainedQty:0,explanation:"",notes:"",archived:false};
        state.assets.push(a); assetId=a.id;
      }
    }
    const existingBalance=state.balances.find(b=>b.assetId===assetId&&b.locationId===locationId);
    if(existingBalance){
      if(!confirm("Este ativo já possui saldo neste local. Atualizar o saldo existente?"))return;
      existingBalance.qty=qty; existingBalance.proof=proof; existingBalance.checkedAt=["confirmed","address"].includes(proof)?now():null;
    }else{
      state.balances.push({id:uid(),assetId,locationId,qty,proof,network:"",notes:"",checkedAt:["confirmed","address"].includes(proof)?now():null});
    }
    closeModal("locationAssetModal");save();
  };
}
ccSetupLocationAssetModal();

function ccAddAssetToLocation(locationId){
  const l=locationById(locationId); if(!l)return;
  $("laLocationId").value=locationId;
  const options=state.assets.filter(a=>!a.archived).sort((a,b)=>a.symbol.localeCompare(b.symbol)).map(a=>`<option value="${a.id}">${esc(a.symbol)} • ${esc(a.name||"")}</option>`).join("");
  $("laAsset").innerHTML='<option value="__new__">+ Cadastrar novo ativo</option>'+options;
  $("locationAssetForm").reset(); $("laLocationId").value=locationId; $("laAsset").value="__new__"; $("laNewFields").classList.remove("hidden");
  openModal("locationAssetModal");
}
window.ccAddAssetToLocation=ccAddAssetToLocation;

const ccLocationBaseRenderCheck=renderCheck;
renderCheck=function(){
  const all=state.locations;
  state.locations=all.filter(l=>!l.archived);
  try{ccLocationBaseRenderCheck()}finally{state.locations=all}
};
fillLocationSelect=function(){
  const old=$("bLocation").value;
  $("bLocation").innerHTML=state.locations.filter(l=>!l.archived).map(l=>`<option value="${l.id}">${esc(l.name)}${l.account?` • ${esc(l.account)}`:""}</option>`).join("");
  if([...$("bLocation").options].some(o=>o.value===old))$("bLocation").value=old;
};

const ccLocationsBaseRenderAll=renderAll;
renderAll=function(){ccLocationsBaseRenderAll();ccRenderLocationsPage();ccUpdateLocationsShortcut()};
ccRenderLocationsPage();ccUpdateLocationsShortcut();
