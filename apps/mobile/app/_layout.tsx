import {Stack} from 'expo-router';
export default function Layout(){return <Stack screenOptions={{headerTintColor:'#0B1F3A'}}><Stack.Screen name="index" options={{title:'Sokogo'}}/><Stack.Screen name="account" options={{title:'My account'}}/></Stack>;}
