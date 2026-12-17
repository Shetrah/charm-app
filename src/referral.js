const { productSettings } = require('./db');
class RuleError extends Error { constructor(code) { super(code); this.code=code; } }
async function progressOf(db,userId,productId) { return (await db.prepare('SELECT count FROM progress WHERE user_id=? AND product_id=?').get(userId,productId))?.count||0; }
async function balance(db,userId,productId) { return await db.prepare('SELECT own_count AS own, ref_count AS referred FROM progress WHERE user_id=? AND product_id=?').get(userId,productId)||{own:0,referred:0}; }
async function hasPurchased(db,userId,productId) { return !!(await db.prepare(`SELECT 1 FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.user_id=? AND i.product_id=? AND i.is_free=0 AND o.payment_status='paid' LIMIT 1`).get(userId,productId)); }
async function add(db,userId,productId,own,ref,orderId) {
  await db.prepare(`INSERT INTO progress(user_id,product_id,count,own_count,ref_count) VALUES(?,?,?,?,?) ON CONFLICT(user_id,product_id) DO UPDATE SET count=count+excluded.count, own_count=own_count+excluded.own_count,ref_count=ref_count+excluded.ref_count`).run(userId,productId,own+ref,own,ref);
  await db.prepare('INSERT INTO reward_audit(user_id,product_id,order_id,kind,units) VALUES(?,?,?,?,?)').run(userId,productId,orderId,own?'own':'referral',own+ref);
}
async function creditPaidItems(db,buyer,items,orderId) {
  for(const item of items) {
    if(item.isFree || item.unitPrice<=0) continue;
    const s=await productSettings(db,item.productId);
    if(!s.enabled) continue;
    if(s.ownCounts) await add(db,buyer.id,item.productId,item.qty,0,orderId);
    if(buyer.referred_by && buyer.referred_by!==buyer.id) {
      const r=await db.prepare('INSERT INTO referral_credits(referrer_id,referred_id,product_id) VALUES(?,?,?) ON CONFLICT DO NOTHING').run(buyer.referred_by,buyer.id,item.productId);
      if(r.changes===1) await add(db,buyer.referred_by,item.productId,0,1,orderId);
    }
  }
}
async function rewardState(db,userId,productId) {
  const s=await productSettings(db,productId), b=await balance(db,userId,productId), u=await db.prepare('SELECT rewards_claimed FROM users WHERE id=?').get(userId);
  const eligible=await hasPurchased(db,userId,productId), own=s.ownCounts?b.own:0;
  const available=s.mixed?Math.floor((own+b.referred)/s.required):Math.floor(own/s.required)+Math.floor(b.referred/s.required);
  const capped=!!s.maxRewards && u.rewards_claimed>=s.maxRewards;
  return {...b, count:s.mixed?own+b.referred:Math.max(own,b.referred),required:s.required,rewardUnits:s.rewardUnits,eligible,enabled:s.enabled,ownCounts:s.ownCounts,mixed:s.mixed,capped,available:eligible&&s.enabled&&!capped?Math.min(available,s.maxRewards?s.maxRewards-u.rewards_claimed:available):0};
}
function claimReward(db,userId,productId,variantId,makeOrder,source) {
  return db.transaction(async ()=>{
    await db.prepare('SELECT id FROM users WHERE id=? FOR UPDATE').get(userId);
    await db.prepare('SELECT user_id FROM progress WHERE user_id=? AND product_id=? FOR UPDATE').get(userId,productId);
    const s=await productSettings(db,productId), b=await rewardState(db,userId,productId);
    if(!s.enabled) throw new RuleError('rewards_paused');
    if(b.capped) throw new RuleError('reward_limit');
    if(!b.eligible || !b.available) throw new RuleError('not_enough_purchases');
    const v=await db.prepare('SELECT v.id FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.id=? AND p.active=1').get(variantId,productId);
    if(!v) throw new RuleError('invalid_variant');
    let own=0, ref=0;
    if(source==='own' && s.ownCounts && b.own>=s.required) own=s.required;
    else if(source==='referral' && b.referred>=s.required) ref=s.required;
    else if(!source && b.referred>=s.required) ref=s.required;
    else if(!source && s.ownCounts && b.own>=s.required) own=s.required;
    else if((!source || source==='mixed') && s.mixed) {ref=Math.min(b.referred,s.required);own=s.required-ref;}
    else throw new RuleError('not_enough_purchases');
    if((await db.prepare('UPDATE variants SET stock=stock-? WHERE id=? AND stock>=?').run(s.rewardUnits,variantId,s.rewardUnits)).changes!==1) throw new RuleError('out_of_stock');
    await db.prepare('UPDATE progress SET count=count-?,own_count=own_count-?,ref_count=ref_count-? WHERE user_id=? AND product_id=?').run(s.required,own,ref,userId,productId);
    await db.prepare('UPDATE users SET rewards_claimed=rewards_claimed+1 WHERE id=?').run(userId);
    const id=await makeOrder([{productId,variantId,qty:s.rewardUnits,unitPrice:0,isFree:true}]);
    if(own) await db.prepare('INSERT INTO reward_audit(user_id,product_id,order_id,kind,units) VALUES(?,?,?,?,?)').run(userId,productId,id,'claim_own',-own);
    if(ref) await db.prepare('INSERT INTO reward_audit(user_id,product_id,order_id,kind,units) VALUES(?,?,?,?,?)').run(userId,productId,id,'claim_referral',-ref);
    return id;
  })();
}
module.exports={creditPaidItems,claimReward,progressOf,rewardState,RuleError};
