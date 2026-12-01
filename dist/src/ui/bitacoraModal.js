export class BitacoraModal {
 constructor(){this.modalEl=document.getElementById('bitacora-modal');document.getElementById('btn-close-bitacora').addEventListener('click',()=>this.hide());}
 show(){if(!this.modalEl.open)this.modalEl.showModal();}
 hide(){this.modalEl.close();}
}
