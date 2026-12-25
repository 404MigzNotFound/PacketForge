import {devices} from '../core/devices.js'
import {starter} from '../core/starter.js'
import {icon} from './icons.js'
import {$,show,panel,esc,ask} from './modal.js'

export function library(app) {
  show('Add node','plus','<div class="library">'+Object.entries(devices).map(([type,d])=>
    '<button class="metal" data-type="'+type+'"><img alt="" src="./assets/'+type+'.svg?studio=3">'+d.name+icon('plus',16)+'</button>').join('')+'</div><p>Choose a device to place it on the canvas. Drag it into position, then connect a cable.</p>')
  panel.querySelector('.library').onclick=e=>{
    const b=e.target.closest('button')
    if(b) app.addNode(b.dataset.type)
  }
}

export function directory(app) {
  const net=app.sim.net
  show('Topology','topology',`<div class="toolbar"><span>${net.nodes.length} nodes · ${net.links.length} links</span><button class="metal" id="new-node">${icon('plus',16)} Add node</button></div>
    <div id="directory">${net.nodes.map(n=>'<button data-id="'+n.id+'"><img alt="" src="./assets/'+n.type+'.svg?studio=3">'+esc(n.name)+'<small>'+n.address+'</small>'+icon('right',14)+'</button>').join('')}</div>
    <footer><button id="restore" class="metal">Restore default</button><button id="clear-board" class="danger">Clear canvas</button></footer>`)
  $('directory').onclick=e=>{
    const button=e.target.closest('button')
    if(button) app.properties(net.nodes.find(n=>n.id===+button.dataset.id))
  }
  $('new-node').onclick=()=>library(app)
  $('restore').onclick=()=>ask('Restore default','Replace the layout, addresses and rules with the starter topology?','Restore',()=>app.replace(starter()))
  $('clear-board').onclick=()=>ask('Clear canvas','Remove all devices, cables and firewall rules from the workspace?','Clear canvas',()=>app.replace({version:1,scenario:'normal',nodes:[],links:[]}))
}
