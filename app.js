"use strict";
const d=window.APG_DATA;
document.getElementById("description").textContent=d.company.description;
for(const product of d.products){
 const c=document.createElement("article");c.className="card";
 for(const [tag,cls,v] of [["h3","card-title",product.name],["p","card-body",product.description],["p","card-tag",product.price]]){
  const e=document.createElement(tag);e.className=cls;e.textContent=v;c.append(e);
 }
 document.getElementById("products").append(c);
}
const tabs=[...document.querySelectorAll("button.tab")];
function show(view){
 for(const t of tabs){const active=t.dataset.view===view;t.classList.toggle("is-active",active); if(active)t.setAttribute("aria-current","page");else t.removeAttribute("aria-current");document.getElementById("view-"+t.dataset.view).hidden=!active;}
}
for(const t of tabs)t.addEventListener("click",()=>show(t.dataset.view));
show("office");
if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).catch(()=>{});}
