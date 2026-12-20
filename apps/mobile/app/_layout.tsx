import {Stack} from 'expo-router';
export default function Layout(){return <Stack screenOptions={{headerTintColor:'#3615aa'}}><Stack.Screen name="index" options={{title:'Charm'}}/><Stack.Screen name="account" options={{title:'My account'}}/></Stack>;}
