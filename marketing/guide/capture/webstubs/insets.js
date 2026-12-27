const React=require("react");const {View}=require("react-native");
exports.NativeSafeAreaProvider=function({children,style,onInsetsChange}){React.useEffect(()=>{onInsetsChange({nativeEvent:{insets:{top:59,right:0,bottom:34,left:0},frame:{x:0,y:0,width:window.innerWidth,height:window.innerHeight}}})},[]);return React.createElement(View,{style:[{flex:1},style]},children)};
