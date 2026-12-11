// Cartographic styling approved from the standalone MyDalil prototype.
// Same OpenFreeMap source, no server request, no subscription.
const CAT={
  shop:{label:'Commerce',color:'#245fba',ink:'#174c98',path:'M5 8h14l1.2 12H3.8L5 8Zm3 1V6a4 4 0 0 1 8 0v3'},
  food:{label:'Restauration',color:'#bd561a',ink:'#8c3d12',path:'M5 3v6a3 3 0 0 0 6 0V3M8 3v17M16 3v10h4M20 3v17M16 13c0-5 0-9 4-10'},
  health:{label:'Santé',color:'#b83852',ink:'#9b2c46',path:'M12 5v14M5 12h14'},
  service:{label:'Service ou hôtel',color:'#7253a3',ink:'#68458f',path:'M5 19h14M7 17v-6m5 6v-6m5 6v-6M5 9l7-5 7 5H5Z'},
};
const SETS={
  shop:{sub:['supermarket','mall','convenience','bakery','books','clothes','shoes','greengrocer','kiosk','butcher','confectionery','department_store','marketplace','hairdresser','jewelry','mobile_phone','electronics','cosmetics','gift','optician','hardware','florist','furniture','newsagent','sports','toys','computer','stationery','beauty','beverages','music','photo','sports','laundry'],cls:['shop','grocery','bakery','clothing_store','chemist','florist','hairdresser','furniture']},
  food:{sub:['restaurant','cafe','fast_food','ice_cream','food_court'],cls:['restaurant','cafe','fast_food','ice_cream','food_court']},
  health:{sub:['pharmacy','hospital','clinic','doctors','dentist','physician','veterinary'],cls:['pharmacy','hospital','doctor','dentist','clinic','veterinary']},
  service:{sub:['hotel','guest_house','hostel','motel','bank','post_office'],cls:['lodging','bank','post']},
};
const names=['coalesce',['get','name:fr'],['get','name_fr'],['get','name:latin'],['get','name_int'],['get','name'],''];
const point=['match',['geometry-type'],['Point','MultiPoint'],true,false];
const catFilter=k=>['any',['in',['get','subclass'],['literal',SETS[k].sub]],['in',['get','class'],['literal',SETS[k].cls]]];
const group=['case',catFilter('food'),'food',catFilter('health'),'health',catFilter('shop'),'shop',catFilter('service'),'service','other'];
const named=['!=',names,''];
const early=['any',
 ['in',['get','subclass'],['literal',['restaurant','cafe','supermarket','marketplace','bakery','mall','hotel','museum','hospital','clinic','pharmacy']]],
 ['in',['get','class'],['literal',['restaurant','cafe','hospital','clinic','pharmacy','grocery','bakery']]]];
const poiMain='dalil-urban-poi';
const poiEarly='dalil-urban-poi-priority';
function icons(map){
  const dim=44; const canvas=document.createElement('canvas');canvas.width=canvas.height=dim;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  if (!c) return
  for(const [k,v] of Object.entries(CAT)){
    const id='dalil-category-'+k;
    if(map.hasImage(id))continue;
    c.resetTransform();c.clearRect(0,0,dim,dim);
    c.beginPath();c.arc(22,22,19,0,Math.PI*2);c.fillStyle=v.color;c.fill();c.strokeStyle='#fff';c.lineWidth=3.2;c.stroke();
    c.translate(9,9);c.scale(26/24,26/24);c.strokeStyle='#fff';c.lineWidth=k==='health'?3.4:2.1;
    c.lineCap='round';c.lineJoin='round';c.stroke(new Path2D(v.path));c.resetTransform();
    map.addImage(id,c.getImageData(0,0,dim,dim),{pixelRatio:2});
  }
}
function filter(which,kind){
  const selection=kind==='all'?['!=',group,'other']:['==',group,kind];
  return which===poiEarly?['all',point,named,selection,early]:['all',point,named,selection];
}
function poi(id,minzoom,maxzoom,compact=false){
  return {
    id,type:'symbol',source:'openmaptiles','source-layer':'poi',minzoom,...(maxzoom?{maxzoom}:{}),filter:filter(id,'all'),
    layout:{
      'icon-image':['concat','dalil-category-',group],
      'icon-size':['interpolate',['linear'],['zoom'],15,0.82,17,1,19,1.08],
      'icon-padding':compact?8:4,'text-padding':compact?5:3,
      'text-field':names,'text-anchor':'left',
      'text-variable-anchor':['right','left','bottom','top'],'text-radial-offset':1.1,
      'text-font':['Noto Sans Regular'],'text-size':['interpolate',['linear'],['zoom'],15,11.4,17,12.4,19,13.2],
      'text-max-width':compact?10:12,'text-line-height':1.1,
      'text-optional':true,'icon-optional':false,
      'symbol-sort-key':['+', ['case',['==',group,'health'],0,['==',group,'service'],13,0],
        ['case',['in',['get','subclass'],['literal',['restaurant','cafe','bakery','mall','supermarket','marketplace','pharmacy','hospital','hotel']]],0,18],
        ['*',0.15,['coalesce',['get','rank'],50]]],
    },
    paint:{
      'text-color':['match',group,'shop',CAT.shop.ink,'food',CAT.food.ink,'health',CAT.health.ink,CAT.service.ink],
      'text-halo-color':'#ffffff','text-halo-width':1.8,'text-halo-blur':0.15,
    },
  };
}
export function urbanMapStyle(raw){
  const style=structuredClone(raw);
  const byId=id=>style.layers.find(l=>l.id===id);
  const paint=(id,key,value)=>{const l=byId(id);if(l)l.paint={...l.paint,[key]:value};};
  const layout=(id,key,value)=>{const l=byId(id);if(l)l.layout={...l.layout,[key]:value};};
  paint('background','background-color','#f2f4f2');
  paint('water','fill-color','#a0cbf2');
  paint('park','fill-color','#cce8d1');
  paint('park','fill-opacity',0.95);
  paint('park','fill-outline-color','#bfddc5');
  paint('park_outline','line-color','#bfddc5');
  paint('landcover_wood','fill-color','#c8e3cc');
  paint('landcover_grass','fill-color','#d5e9d8');
  paint('landcover_grass','fill-opacity',0.72);
  paint('landuse_residential','fill-color','#eeeae4');
  paint('landuse_school','fill-color','#e3e7e1');
  paint('landuse_hospital','fill-color','#eee5e7');
  const b=byId('building');
  if(b){delete b.maxzoom;b.paint={...b.paint,'fill-color':'#e5e2dc','fill-outline-color':'#d9d6cf'};}
  style.layers=style.layers.filter(l=>l.id!=='building-3d');
  for (const layer of style.layers) {
    if (['poi_r1','poi_r7','poi_r20'].includes(layer.id)) {
      layer.filter = ['all', layer.filter, ['==',group,'other']];
    }
  }
  const ramps=[
    [/motorway/, '#ffd36e','#c3973d',[5,.32,9,1.75,12,4,14,7.3,16,13.9,18,24,20,43]],
    [/trunk_primary/, '#ffe29b','#c9a259',[5,.25,9,1.45,12,3.5,14,6.6,16,12.8,18,22,20,41]],
    [/secondary_tertiary/, '#fff1cb','#d0b886',[8,.3,12,2.25,14,4.2,16,8.4,18,15,20,26]],
    [/(?:_link|_minor|_street)/, '#ffffff','#d1d6d1',[12,.3,14,2.15,16,5.5,18,10,20,19]],
  ];
  for(const l of style.layers){
    if(l.type!=='line'||l['source-layer']!=='transportation'||!/^(road|bridge|tunnel)_/.test(l.id))continue;
    if(/rail|path|service/.test(l.id))continue;
    const r=ramps.find(x=>x[0].test(l.id));if(!r)continue;
    const [,inner,outer,stops]=r;
    const casing=l.id.endsWith('_casing');
    const graded=stops.map((n,i)=>i%2?n*(l.id.includes('_link')?.68:1)+(casing?0.35+0.12*i:0):n);
    l.paint={...l.paint,'line-color':casing?outer:inner,'line-width':['interpolate',['linear'],['zoom'],...graded]};
    if(l.id.startsWith('tunnel_'))l.paint['line-opacity']=0.69;
  }
  for(const l of style.layers){
    if(l.type==='symbol'&&['place','poi','transportation_name','waterway','water_name','aerodrome_label'].includes(l['source-layer'])&&/name/.test(JSON.stringify(l.layout?.['text-field']??'')))l.layout={...l.layout,'text-field':names};
  }
  layout('highway-name-major','text-font',['Noto Sans Bold']);
  layout('highway-name-major','text-size',['interpolate',['linear'],['zoom'],12,11,15,12.5,17,13.1,19,14]);
  paint('highway-name-major','text-color','#3f392c');
  paint('highway-name-major','text-halo-color','#fffaf0');
  paint('highway-name-major','text-halo-width',1.65);
  paint('highway-name-minor','text-color','#49534e');
  paint('highway-name-minor','text-halo-color','#ffffff');
  paint('highway-name-minor','text-halo-width',1.25);
  layout('highway-name-minor','text-size',['interpolate',['linear'],['zoom'],15,10.5,17,11.4,19,13]);
  for(const id of ['label_city','label_city_capital'])if(byId(id))byId(id).maxzoom=14.75;
  if(byId('poi_transit'))byId('poi_transit').minzoom=16.1;
  return style;
}

/** Four tiny icons generated locally once per style load, no image requests. */
export function installUrbanPoi(map) {
  icons(map)
  const before = map.getLayer('highway-name-minor') ? 'highway-name-minor' : undefined
  if (!map.getLayer(poiMain)) map.addLayer(poi(poiMain, 16.05), before)
  if (!map.getLayer(poiEarly)) map.addLayer(poi(poiEarly, 14.95, 16.05, true), before)
}
