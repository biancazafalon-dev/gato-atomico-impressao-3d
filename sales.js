function setupSales({$,money,esc,toast,newRecordId,products,client}) {
  const root=$('view-sales');
  const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
  const brl=c=>money(c/100);
  const cents=v=>Math.round(Number(v)*100);
  const amount=(name,label,value=0)=>`<label>${label}<input name="${name}" type="number" min="0" max="9999999.99" step="0.01" required value="${(value/100).toFixed(2)}"></label>`;
  const select=(name,label,list)=>`<label>${label}<select name="${name}">${list.map(x=>`<option>${x}</option>`).join('')}</select></label>`;
  let enabled=false, page=0, request=0, rows=[], editing=null, session=0;
  const size=15;
  root.innerHTML=`
    <div class="page-head"><div><div class="eyebrow">Gestão financeira · Admin</div><h1>Vendas</h1></div>
    <button class="btn sale-primary" id="newSale">+ Nova venda</button></div>
    <details id="fair">
      <summary>Venda presencial <span>Registro rápido</span></summary>
      <div class="fair-body">
        <fieldset id="fairFields">
          <div class="fair-catalog">
            <input type="search" id="fairSearch" placeholder="Buscar produto…" aria-label="Buscar produto">
            <div id="fairProducts"></div>
            <details id="fairCustom"><summary>+ Produto avulso</summary>
              <input id="fairName" placeholder="Nome do produto" aria-label="Nome do produto" maxlength="200">
              ${amount('fairCost','Custo unitário (R$)')}${amount('fairPrice','Preço unitário (R$)')}
              <button type="button" class="btn ghost" id="fairAdd">Adicionar ao pedido</button>
            </details>
          </div>
          <div class="fair-checkout">
            <div id="fairLines"></div>
            <div class="fair-totals">${amount('fairDiscount','Desconto (R$)')}<strong id="fairTotal"></strong></div>
            <div class="fair-methods" role="group" aria-label="Forma de pagamento">
              ${['Pix','Dinheiro','Crédito','Débito'].map((m,i)=>`<button type="button" aria-pressed="false" data-method="${['Pix','Dinheiro','Cartão de crédito','Cartão de débito'][i]}">${m}</button>`).join('')}
            </div>
            <small>Confirme após receber. A venda será registrada como paga e entregue hoje, sem identificar o cliente.</small>
          </div>
        </fieldset>
        <p role="status" id="fairStatus"></p>
        <button class="btn sale-primary" id="fairSave" type="button" disabled>Confirmar venda</button>
      </div>
    </details>
    <div class="sale-bar"><label>Período <input id="saleMonth" type="month" required min="1900-01" max="9999-12" value="${today().slice(0,7)}"></label>
    <button class="btn ghost" id="reloadSales">Atualizar</button></div>
    <div id="saleMetrics"></div><p id="saleNote" role="status"></p>
    <h2>Histórico de pedidos</h2><div id="saleList"></div>
    <div class="sale-bar"><button class="btn ghost" id="salePrev">Anterior</button><span id="salePage"></span><button class="btn ghost" id="saleNext">Próxima</button></div>
    <dialog class="modal" id="saleDialog" aria-labelledby="saleTitle"><form class="modal-inner" id="saleForm">
      <div class="modal-head"><h2 id="saleTitle"></h2><button type="button" class="close" aria-label="Fechar" id="saleClose">×</button></div>
      <div class="sale-grid"><label>Cliente<input name="customer" maxlength="120" required pattern=".*\\S.*" autofocus></label>
      <label>Telefone ou WhatsApp<input name="phone" type="tel" maxlength="40"></label>
      <label>Data da venda<input name="sold_on" type="date" min="1900-01-01" max="9999-12-31" required></label>
      ${select('stage','Produção',['Aguardando','Em produção','Pronto para entrega','Entregue','Cancelado'])}</div>
      <h3>Produtos</h3><div id="saleItems"></div>
      <button type="button" class="btn ghost" id="saleAdd">+ Adicionar produto</button>
      <div class="sale-grid">
      ${amount('discount','Desconto (R$)')}${amount('shipping','Frete repassado (R$)')}
      ${select('method','Forma de pagamento',['A definir','Pix','Dinheiro','Cartão de crédito','Cartão de débito','Transferência','Outro'])}
      ${select('payment','Pagamento',['Pendente','Parcialmente pago','Pago'])}
      ${amount('partial','Já recebido (R$)')}</div>
      <label>Observações<textarea name="notes" maxlength="2000" rows="2"></textarea></label>
      <div id="saleSummary"></div><p role="alert" id="saleError"></p>
      <div class="modal-actions"><button type="button" id="saleCancel" class="btn ghost">Cancelar pedido</button>
      <button id="saleSave" class="btn sale-primary">Salvar venda</button></div>
    </form></dialog>`;
  const form=$('saleForm'), f=form.elements, dialog=$('saleDialog'), month=$('saleMonth'), items=$('saleItems');
  function access(ok){
    enabled=ok;
    $('salesNav').classList.toggle('hidden',!ok);
    if(ok)return;
    session++; request++; page=0; rows=[]; editing=null;
    resetFair();$('fair').open=false;$('fairProducts').replaceChildren();
    dialog.close();form.reset();
    for(const id of ['saleList','saleMetrics','saleNote','saleItems','saleSummary','salePage','saleError'])$(id).replaceChildren();
  }
  const payment=r=>r.received===r.total?'Pago':r.received?'Parcialmente pago':'Pendente';
  async function load(){
    if(!enabled)return;
    const key=++request;
    $('saleMetrics').replaceChildren();$('saleList').replaceChildren();rows=[];
    $('salePrev').disabled=$('saleNext').disabled=true;
    $('salePage').textContent='';
    if(!month.checkValidity()){ $('saleNote').textContent='Escolha um mês válido.';return }
    $('saleNote').textContent='Carregando vendas…';
    const [y,m]=month.value.split('-').map(Number), start=month.value+'-01';
    const end=month.value+'-'+new Date(y,m,0).getDate();
    try {
      const [list,summary]=await Promise.all([
        client().from('maker_sales').select('*',{count:'exact'}).gte('sold_on',start).lte('sold_on',end)
          .order('sold_on',{ascending:false}).order('created_at',{ascending:false}).order('id').range(page*size,page*size+size-1),
        client().from('maker_sales_monthly').select('*').eq('month',start).maybeSingle()
      ]);
      if(key!==request)return;
      if(list.error||summary.error)throw list.error||summary.error;
      rows=list.data;
      const {orders=0,revenue=0,costs=0,paid=0,freight=0}=summary.data||{};
      $('saleMetrics').innerHTML=[['Faturamento',brl(revenue)],['Custos de produção',brl(costs)],['Lucro estimado',brl(revenue-costs-freight)],['Vendas',orders]]
        .map(([label,v])=>`<div>${label}<strong>${v}</strong></div>`).join('');
      $('saleNote').textContent=`Recebido: ${brl(paid)} · A receber: ${brl(revenue-paid)} · Frete: ${brl(freight)}. Pedidos cancelados ficam fora dos totais.`;
      $('saleList').innerHTML=rows.map((r,i)=>`<article>
        <div><strong>${esc(r.customer)}</strong><small>${r.sold_on.split('-').reverse().join('/')}</small></div>
        <div>${r.items.map(x=>esc(x.qty)+' × '+esc(x.name)).join('<br>')}</div>
        <div>${esc(r.stage)}<small>${payment(r)} · ${esc(r.method)}</small></div>
        <strong>${brl(r.total)}</strong><button class="btn ghost" data-edit="${i}">Ver / editar</button></article>`).join('')||'<p>Nenhuma venda neste mês. Use “Nova venda” para registrar um pedido.</p>';
      $('salePage').textContent=`Página ${page+1} de ${Math.max(1,Math.ceil(list.count/size))}`;
      $('salePrev').disabled=!page;$('saleNext').disabled=(page+1)*size>=list.count;
    }catch{if(key===request)$('saleNote').textContent='Falha ao carregar as vendas. Clique em Atualizar para tentar novamente.'}
  }
  function add(x={qty:1,price:0,cost:0}){
    const row=document.createElement('div');
    row.className='sale-grid sale-line';
    const catalog=products();
    row.innerHTML=`<label>Produto<select name="product"><option value="">Personalizado</option>
      ${catalog.map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('')}</select></label>
      <label>Nome do item<input name="itemName" value="${esc(x.name)}" maxlength="200" required pattern=".*\\S.*"></label>
      <label>Quantidade<input name="qty" type="number" min="1" max="100000" required value="${Number(x.qty)}"></label>
      ${amount('cost','Custo unitário (R$)',x.cost)}${amount('price','Preço unitário (R$)',x.price)}
      <button type="button" class="btn ghost">Remover</button>`;
    const picker=row.querySelector('select'),[name,,cost,price]=row.querySelectorAll('input');
    picker.value=String(catalog.findIndex(p=>p.id===x.productId));
    if(picker.selectedIndex<0)picker.value='';
    picker.onchange=()=>{
      const p=catalog[picker.value];
      name.value=p?.name||'';cost.value=Number(p?.cost||0).toFixed(2);price.value=Number(p?.price||0).toFixed(2);
      calculate();
    };
    row.querySelector('button').onclick=()=>{if(items.children.length>1){row.remove();calculate()}};
    items.append(row);calculate();
  }
  function calculate(){
    let subtotal=0,cost=0;
    const lines=Array.from(items.children,row=>{
      row.querySelector('button').disabled=items.children.length===1;
      const [name,q,c,p]=row.querySelectorAll('input'),qty=Number(q.value);
      subtotal+=qty*cents(p.value);cost+=qty*cents(c.value);
      return {productId:products()[row.querySelector('select').value]?.id||null,name:name.value.trim(),qty,cost:cents(c.value),price:cents(p.value)};
    });
    const discount=cents(f.discount.value),shipping=cents(f.shipping.value),total=subtotal-discount+shipping;
    f.discount.setCustomValidity(discount>subtotal?'O desconto supera o valor dos produtos.':'');
    const partial=f.payment.value==='Parcialmente pago';
    f.partial.disabled=!partial;f.partial.parentElement.hidden=!partial;
    const received=partial?cents(f.partial.value):f.payment.value==='Pago'?total:0;
    f.partial.setCustomValidity(partial&&(received<=0||received>=total)?'Informe um valor maior que zero e menor que o total.':'');
    $('saleAdd').disabled=lines.length>=100;
    $('saleSummary').textContent=`Total: ${brl(total)} · Custo: ${brl(cost)} · Lucro estimado: ${brl(total-shipping-cost)}`;
    return {items:lines,discount,shipping,received};
  }
  function open(r){
    if(!enabled||$('saleSave').disabled)return;
    editing=r;form.reset();items.replaceChildren();
    $('saleTitle').textContent=r?'Editar venda':'Nova venda';
    $('saleError').textContent='';$('saleCancel').hidden=!r||r.stage==='Cancelado';
    f.sold_on.value=today();
    if(r){
      for(const key of ['customer','phone','sold_on','stage','method','notes'])f[key].value=r[key];
      for(const key of ['discount','shipping'])f[key].value=(r[key]/100).toFixed(2);
      f.payment.value=payment(r);f.partial.value=(r.received/100).toFixed(2);
      r.items.forEach(add);
    }else add();
    dialog.showModal();dialog.scrollTop=0;
  }
  form.oninput=calculate;form.onchange=calculate;
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!enabled||$('saleSave').disabled)return;
    const record=calculate(), token=session;
    if(!form.reportValidity())return;
    for(const key of ['customer','phone','sold_on','stage','method','notes'])record[key]=f[key].value.trim();
    if(record.stage==='Cancelado'&&editing?.stage!=='Cancelado'&&!confirm('Cancelar este pedido e retirá-lo dos totais?'))return;
    $('saleSave').disabled=true;$('saleError').textContent='Salvando…';
    try{
      const table=client().from('maker_sales');
      const query=editing?table.update(record).eq('id',editing.id).eq('version',editing.version):table.insert(record);
      const result=await query.select('id').maybeSingle();
      if(token!==session)return;
      if(result.error)throw result.error;
      if(!result.data){$('saleError').textContent='Pedido alterado em outra sessão. Atualize o histórico antes de editar.';return}
      dialog.close();month.value=record.sold_on.slice(0,7);page=0;load();toast('Venda salva');
    }catch{if(token===session)$('saleError').textContent='Não foi possível confirmar a venda. Confira o histórico antes de reenviar.'}
    finally{$('saleSave').disabled=false}
  };
  $('saleCancel').onclick=()=>{f.stage.value='Cancelado';form.requestSubmit()};
  $('saleClose').onclick=()=>dialog.close();
  $('saleAdd').onclick=()=>add();
  $('newSale').onclick=()=>open(null);
  $('saleList').onclick=e=>{if(e.target.dataset.edit!==undefined)open(rows[e.target.dataset.edit])};
  month.onchange=()=>{page=0;load()};
  $('salePrev').onclick=()=>{page--;load()};
  $('saleNext').onclick=()=>{page++;load()};
  $('reloadSales').onclick=()=>{page=0;load()};
  // Caixa presencial. O mesmo ID acompanha todas as tentativas de uma venda.
  const field=name=>$('fairFields').querySelector('[name="'+name+'"]');
  const discountField=field('fairDiscount');
  const methods=[...$('fair').querySelectorAll('[data-method]')];
  const cart=[];
  let method='', pending=null, saving=false;
  const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function catalog(){
    const term=normalize($('fairSearch').value.trim());
    $('fairProducts').innerHTML=products().map((p,i)=>normalize(p.name).includes(term)?
      `<button type="button" data-pick="${i}">${esc(p.name)}<strong>${brl(cents(p.price))}</strong></button>`:'').join('')||'Nenhum produto encontrado. Adicione um avulso abaixo.';
  }
  function totals(){
    const subtotal=cart.reduce((v,x)=>v+x.price*x.qty,0);
    discountField.max=(subtotal/100).toFixed(2);
    const total=subtotal-cents(discountField.value);
    $('fairTotal').textContent=brl(total);
    $('fairSave').disabled=saving||!cart.length||!method||total<=0||!discountField.validity.valid||
      !!$('fairLines').querySelector('input:invalid');
    $('fairSave').textContent=saving?'Salvando…':pending?'Verificar e tentar novamente':`Confirmar venda · ${brl(total)}`;
    methods.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.method===method)));
    return total;
  }
  function draw(){
    $('fairLines').innerHTML=cart.map((x,i)=>`<div class="fair-line">
      <b>${esc(x.name)}</b>
      <div><button type="button" data-less="${i}" aria-label="Diminuir quantidade de ${esc(x.name)}">−</button>
      <strong>${x.qty}</strong><button type="button" data-more="${i}" aria-label="Aumentar quantidade de ${esc(x.name)}">+</button></div>
      <label>R$ / un.<input type="number" inputmode="decimal" data-unit="${i}" min="0" max="9999999.99" step="0.01" required value="${(x.price/100).toFixed(2)}"></label>
    </div>`).join('')||'<small>Toque nos produtos para montar a venda.</small>';
    totals();
  }
  function resetFair(){
    cart.length=0;method='';pending=null;saving=false;
    $('fairFields').disabled=false;
    $('fairFields').querySelectorAll('input').forEach(input=>input.value=input.defaultValue);
    $('fairCustom').open=false;$('fairStatus').textContent='';
    draw();
  }
  $('fair').ontoggle=()=>{if(enabled&&$('fair').open){catalog();draw()}};
  $('fairSearch').oninput=catalog;
  $('fairProducts').onclick=e=>{
    const pick=e.target.closest('[data-pick]');
    if(!pick||pending)return;
    const p=products()[pick.dataset.pick], existing=cart.find(x=>x.productId===p.id);
    $('fairStatus').textContent='';
    if(existing)existing.qty=Math.min(100000,existing.qty+1);
    else if(cart.length<100)cart.push({productId:p.id,name:p.name,qty:1,cost:cents(p.cost),price:cents(p.price)});
    else return $('fairStatus').textContent='Limite de 100 itens por pedido.';
    draw();
  };
  $('fairAdd').onclick=()=>{
    const name=$('fairName').value.trim(),price=field('fairPrice'),cost=field('fairCost');
    if(!name)return $('fairName').focus();
    if(!price.reportValidity()||!cost.reportValidity())return;
    if(cart.length>=100)return $('fairStatus').textContent='Limite de 100 itens por pedido.';
    cart.push({productId:null,name,qty:1,cost:cents(cost.value),price:cents(price.value)});
    price.value=cost.value='0.00';$('fairName').value='';$('fairCustom').open=false;
    $('fairStatus').textContent='';draw();
  };
  $('fairLines').onclick=e=>{
    const {less,more}=e.target.dataset;
    if(less!==undefined&&--cart[less].qty===0)cart.splice(Number(less),1);
    else if(more!==undefined&&cart[more].qty<100000)cart[more].qty++;
    else if(less===undefined)return;
    draw();
  };
  $('fairLines').oninput=e=>{cart[e.target.dataset.unit].price=cents(e.target.value);totals()};
  discountField.oninput=totals;
  methods.forEach(b=>b.onclick=()=>{method=b.dataset.method;totals()});
  $('fairSave').onclick=async()=>{
    if(!enabled||saving||$('fairSave').disabled)return;
    const token=session, received=totals();
    if(!pending){
      pending={id:newRecordId(),customer:'Venda presencial',items:cart.slice(),sold_on:today(),method,
        stage:'Entregue',discount:cents(discountField.value),shipping:0,received};
    }
    saving=true;$('fairFields').disabled=true;totals();
    $('fairStatus').textContent='Registrando venda…';
    try{
      const table=client().from('maker_sales');
      let result=await table.insert(pending).select('id').single();
      if(token!==session)return;
      if(result.error?.code==='23505')result=await client().from('maker_sales').select('id').eq('id',pending.id).single();
      if(token!==session)return;
      if(result.error||result.data?.id!==pending.id)throw result.error;
      const receipt=`Venda registrada · ${brl(pending.received)} · ${method}`;
      month.value=pending.sold_on.slice(0,7);page=0;
      resetFair();catalog();$('fairStatus').textContent=receipt;load();
    }catch(error){
      if(token!==session)return;
      saving=false;
      if(error?.code&&error.code!=='23505'){
        pending=null;$('fairFields').disabled=false;
        $('fairStatus').textContent='Venda recusada. Confira os valores e o acesso à conta.';
      }else $('fairStatus').textContent='Sem confirmação. Verifique a conexão e tente novamente com o mesmo pedido.';
      totals();
    }
  };
  return {access,load};
}
