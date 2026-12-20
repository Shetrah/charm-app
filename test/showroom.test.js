const {test}=require('node:test');const assert=require('node:assert/strict');const {validateShowroom,recommend}=require('../src/showroom');
test('showroom rejects invented pricing fields, insecure media and unknown specifications',()=>{
 for(const content of [{price:1},{media:[{type:'image',url:'javascript:alert(1)',title:'x'}]},{variantDetails:{1:{discount:10}}},{translations:{en:{unsafeClaim:'x'}}}])assert.throws(()=>validateShowroom(content));
});
test('approved metadata preserves order and variant binding',()=>{const result=validateShowroom({translations:{en:{usage:'Approved instructions'}},media:[{type:'video',url:'https://media.example/demo.mp4',title:'Demo',variantId:2}],purposes:['kitchen'],variantDetails:{2:{volumeMl:500,sku:'K500'}}});assert.equal(result.media[0].variantId,2);assert.equal(result.variantDetails[2].volumeMl,500);});
test('recommendations require published purpose, stock, budget and exact approved fragrance',()=>{const product={id:1,showroom:{published:true,content:{purposes:['kitchen'],variantDetails:{2:{fragrance:'Lemon'}}}},variants:[{id:2,stock:3,priceNowKes:200},{id:3,stock:0,priceNowKes:100}]};assert.deepEqual(recommend([product],{purpose:'kitchen',budget:250,fragrance:'Lemon'}),[{productId:1,variantId:2,price:200}]);assert.equal(recommend([product],{purpose:'floors'}).length,0);assert.equal(recommend([{...product,showroom:{...product.showroom,published:false}}]).length,0);});

test('variant education is localized and validated separately from product defaults',()=>{
 const content=validateShowroom({translations:{en:{usage:'General use'}},variantDetails:{2:{sku:'V2',translations:{en:{usage:'Variant-specific approved use'},sw:{safety:'Tahadhari'}}}}});
 assert.equal(content.variantDetails[2].translations.en.usage,'Variant-specific approved use');
 assert.equal(content.translations.en.usage,'General use');
 assert.throws(()=>validateShowroom({variantDetails:{2:{translations:{en:{price:'invented'}}}}}));
});

test('variant groups retain separate purchasable option specifications',()=>{
 const content=validateShowroom({variantDetails:{11:{groupName:'a',volumeMl:250,sku:'a1'},12:{groupName:'a',volumeMl:500,sku:'a2'},21:{groupName:'b',volumeMl:250,sku:'b1'}}});
 assert.equal(content.variantDetails[11].groupName,content.variantDetails[12].groupName);
 assert.notEqual(content.variantDetails[11].sku,content.variantDetails[12].sku);
 assert.equal(content.variantDetails[21].groupName,'b');
 assert.throws(()=>validateShowroom({variantDetails:{11:{groupName:[]}}}));
});
