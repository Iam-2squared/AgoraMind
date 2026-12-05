import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observe} from '../src/computer.mjs';
const env={OPENAI_API_KEY:'test-key'};
const call=(actions=[{type:'screenshot'}],checks=[])=>({id:'resp_1',status:'completed',output:[{type:'computer_call',call_id:'call_1',actions,pending_safety_checks:checks}]});
const answer=(value={rows:[]})=>({id:'resp_2',status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(value)}]}]});
const page=()=>({url:()=> 'https://finance.yahoo.co.jp/stocks/ranking/bbs',screenshot:async()=> 'cG5n',mouse:{move:async()=>{},wheel:async()=>{}}});
const mock=(outputs,requests=[])=>async(_url,init)=>{requests.push(JSON.parse(init.body));return Response.json(outputs.shift());};
test('passes screenshot with original call id and parses final JSON',async()=>{
 const requests=[];
 const result=await observe({page:page(),env,prompt:'test',fetcher:mock([call(),answer()],requests)});
 assert.deepEqual(result,{rows:[]});
 assert.equal(requests[1].previous_response_id,'resp_1');
 assert.equal(requests[1].input[0].call_id,'call_1');
 assert.equal(requests[1].input[0].output.image_url,'data:image/png;base64,cG5n');
});
test('does not accept fabricated output without screenshot',async()=>{
 await assert.rejects(observe({page:page(),env,prompt:'test',fetcher:mock([answer()])}),/No screenshot/);
});
test('refuses clicks and unresolved safety checks',async()=>{
 await assert.rejects(observe({page:page(),env,prompt:'test',fetcher:mock([call([{type:'click'}])])}),/Unsupported/);
 await assert.rejects(observe({page:page(),env,prompt:'test',fetcher:mock([call(undefined,[{id:'check'}])])}),/safety check/);
});
test('fails on action budget exhaustion or blocked page',async()=>{
 await assert.rejects(observe({page:page(),env,prompt:'test',maxCalls:0,fetcher:mock([call()])}),/budget/);
 await assert.rejects(observe({page:page(),env,prompt:'test',fetcher:mock([call(),answer({blocked:true})])}),/restricted/);
});
