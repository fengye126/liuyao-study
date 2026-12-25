// 主库以新数组提交。只保留当前批次的排序、分类和按需生成的搜索文本。
window.createCaseIndex = function(getRows,categories,parseDate){
  let source,ordered,counts,queryCache,pending;
  const schedule=row=>/^\d{4}-\d{2}-\d{2}$/.test(row.followUpAt||'')?row.followUpAt:'';
  function followUps(){
    if(!pending){
      pending=ordered.filter(row=>row.revisit).sort((a,b)=>{
        const dateA=schedule(a),dateB=schedule(b);
        if(!dateA||!dateB)return Number(Boolean(dateB))-Number(Boolean(dateA));
        return dateA.localeCompare(dateB);
      });
    }
    return pending;
  }
  let searchText=new WeakMap();
  function releaseSearch(){
    queryCache=null;
    searchText=new WeakMap();
  }
  function refresh(){
    const rows=getRows();
    if(source===rows)return;
    const cats=Object.create(null);
    for(const cat of categories)cats[cat]=0;
    let revisit=0;
    ordered=rows.map(row=>{
      if(row.cat)cats[row.cat]=(cats[row.cat]||0)+1;
      if(row.revisit)revisit++;
      return {row,time:parseDate(row.date)?.getTime()||0};
    }).sort((a,b)=>b.time-a.time).map(item=>item.row);
    counts={all:rows.length,cats,revisit};
    source=rows;
    pending=null;
    releaseSearch();
  }
  function matches(c,q){
    if(!searchText.has(c)){
      const history=Array.isArray(c.resultHistory)?c.resultHistory.map(item=>item?.text):[];
      const text=[c.q,c.cat,c.hex,c.change,c.moveText,c.jingguo,c.result,c.reviewNote,c.note,c.date,
        c.background,c.judgment,c.verifyPlan,c.outcome,(c.tags||[]).join(' '),c.yongShen?.role].join(' ');
      searchText.set(c,[text,c.followUpAt,...history].join('\n').toLowerCase());
    }
    return searchText.get(c).includes(q);
  }
  function filtered(q,category='全部',revisitOnly=false){
    refresh();
    const pool=revisitOnly?followUps():ordered;
    if(!q&&category==='全部')return pool;
    const key=JSON.stringify([q,category,revisitOnly]);
    if(queryCache?.key!==key){
      queryCache={key,rows:pool.filter(c=>(category==='全部'||c.cat===category)&&(!q||matches(c,q)))};
    }
    return queryCache.rows;
  }
  return {filtered,releaseSearch,schedule,all(){refresh();return ordered.slice()},counts(){refresh();return counts}};
};
