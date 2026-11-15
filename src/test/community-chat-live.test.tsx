import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks=vi.hoisted(()=>({
  list:vi.fn(),send:vi.fn(),hide:vi.fn(),admin:false,
  broadcast:undefined as (()=>void)|undefined,remove:vi.fn(),channel:vi.fn(),
  session:{user:{id:'fictional-customer'}},
}));
vi.mock('@tanstack/react-router',()=>({createFileRoute:()=> (options:object)=>({...options,useSearch:()=>({})})}));
vi.mock('@tanstack/react-start',()=>({useServerFn:(fn:unknown)=>fn}));
vi.mock('@/lib/community.functions',()=>({communityQueryOptions:()=>({queryKey:['community-messages'],queryFn:mocks.list}),sendCommunityMessage:mocks.send,hideCommunityMessage:mocks.hide}));
vi.mock('@/lib/investments.functions',()=>({isAdmin:async()=>mocks.admin}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:async()=>({data:{session:mocks.session}})},realtime:{setAuth:async()=>{}},channel:mocks.channel,removeChannel:mocks.remove}}));
import { Route } from '@/routes/_authenticated/chat';
vi.mock('@/components/CommunityReceiptComposer',()=>({CommunityReceiptComposer:()=>null}));
vi.mock('@/components/CommunityCounts',()=>({CommunityCounts:()=>null}));

const message={id:'fictional-message',sender_code:'FIC001',body:'Olá do cliente fictício',sent_at:'2026-11-15T02:00:00Z',mine:false};
function mount(){
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const Component=(Route as unknown as {component:()=>React.ReactNode}).component;
  render(<QueryClientProvider client={client}><Component /></QueryClientProvider>);
  return client;
}
beforeEach(()=>{
  vi.clearAllMocks();mocks.admin=false;mocks.broadcast=undefined;
  mocks.list.mockResolvedValue([message]);mocks.send.mockResolvedValue({ok:true});mocks.hide.mockResolvedValue({ok:true});
  mocks.channel.mockImplementation(()=>({on:(_type:string,_filter:unknown,callback:()=>void)=>{mocks.broadcast=callback;},subscribe:(callback:(s:string)=>void)=>callback('SUBSCRIBED')}));
  Element.prototype.scrollIntoView=vi.fn();
});
afterEach(()=>cleanup());
it('updates mounted chat immediately after a private empty event, without navigation',async()=>{
  mount();await screen.findByText(message.body);
  await waitFor(()=>expect(mocks.channel).toHaveBeenCalledWith('community-chat:fictional-customer',{config:{private:true}}));
  mocks.list.mockResolvedValue([message,{...message,id:'second',body:'Resposta fictícia em tempo real',sender_code:'FIC002'}]);
  act(()=>mocks.broadcast?.());
  await screen.findByText('Resposta fictícia em tempo real');
});
it('sends and reads back a fictitious message through the chat',async()=>{
  mount();await screen.findByText(message.body);
  mocks.send.mockImplementation(async({data}:{data:{body:string}})=>{mocks.list.mockResolvedValue([message,{...message,id:'own',mine:true,body:data.body}]);return {ok:true};});
  fireEvent.change(screen.getByRole('textbox',{name:'Mensagem'}),{target:{value:'Mensagem fictícia enviada'}});
  fireEvent.click(screen.getByRole('button',{name:'Enviar mensagem'}));
  await screen.findByText('Mensagem fictícia enviada');
  expect(mocks.send).toHaveBeenCalledWith({data:{body:'Mensagem fictícia enviada'}});
});
it('does not expose private profile fields or interpret message text as HTML',async()=>{
  mocks.list.mockResolvedValue([{...message,body:'<img src=x onerror=alert(1)>',email:'private@example.invalid',user_id:'private-uuid',name:'Private Person'}]);
  mount();await screen.findByText('<img src=x onerror=alert(1)>');
  expect(document.querySelector('img')).toBeNull();
  for(const personal of ['private@example.invalid','private-uuid','Private Person'])expect(document.body.textContent).not.toContain(personal);
});
it('does not offer moderation to ordinary customers',async()=>{
  mount();await screen.findByText(message.body);
  expect(screen.queryByRole('button',{name:'Ocultar mensagem'})).toBeNull();
  expect(mocks.hide).not.toHaveBeenCalled();
});
it('administrator can hide a message and it disappears on readback',async()=>{
  mocks.admin=true;vi.spyOn(window,'confirm').mockReturnValue(true);
  mount();await screen.findByRole('button',{name:'Ocultar mensagem'});
  mocks.hide.mockImplementation(async()=>{mocks.list.mockResolvedValue([]);return {ok:true};});
  fireEvent.click(screen.getByRole('button',{name:'Ocultar mensagem'}));
  await waitFor(()=>expect(screen.queryByText(message.body)).toBeNull());
  expect(mocks.hide).toHaveBeenCalledWith({data:{id:message.id}});
});
it('removes the private subscription when the chat closes',async()=>{
  mount();await screen.findByText(message.body);cleanup();expect(mocks.remove).toHaveBeenCalledTimes(1);
});