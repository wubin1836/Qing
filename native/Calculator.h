// Bind to a single Apple Calculator instance. No global keystrokes, keyboard focus
// hacks or clipboard. Only the standard keypad is allowed.
static void calcFind(AXUIElementRef el,NSMutableDictionary *items,int depth){
    if(depth>10||items.count>70)return;
    NSString *ident=attr(el,kAXIdentifierAttribute);
    if([ident isKindOfClass:NSString.class]&&ident.length)items[ident]=(__bridge id)el;
    if([attr(el,kAXRoleAttribute) isEqual:@"AXButton"]||[ident isEqual:@"StandardInputView"])return;
    for(id child in attr(el,kAXChildrenAttribute))calcFind((__bridge AXUIElementRef)child,items,depth+1);
}
static void calcStrings(AXUIElementRef el,NSMutableArray *out,int n){
    if(!el||n>6)return;
    id v=attr(el,kAXValueAttribute);
    if([v isKindOfClass:NSString.class]&&[v length]){
        NSString *clean=[v stringByReplacingOccurrencesOfString:@"[\\s,\\u200e\\u200f\\u202a-\\u202e\\u2066-\\u2069]" withString:@"" options:NSRegularExpressionSearch range:NSMakeRange(0,[v length])];
        clean=[clean stringByReplacingOccurrencesOfString:@"−" withString:@"-"];
        if(clean.length)[out addObject:clean];
    }
    for(id child in attr(el,kAXChildrenAttribute))calcStrings((__bridge AXUIElementRef)child,out,n+1);
}
static NSArray *calcDisplay(id el){
    NSMutableArray *out=[NSMutableArray array];
    calcStrings((__bridge AXUIElementRef)el,out,0);
    return out;
}
static void compute(NSDictionary *req){
    NSString *expr=req[@"expression"];
    if(![expr isKindOfClass:NSString.class]||expr.length>30||[expr rangeOfString:@"^[0-9]{1,9}(?:\\.[0-9]{1,4})?[+*/-][0-9]{1,9}(?:\\.[0-9]{1,4})?$" options:NSRegularExpressionSearch].location==NSNotFound)fail(@"请输入两个数字和一个四则运算符。");
    NSRunningApplication *app=[NSRunningApplication runningApplicationWithProcessIdentifier:[req[@"pid"] intValue]];
    if(![app.bundleIdentifier isEqual:@"com.apple.calculator"]||![app.bundleURL.path hasPrefix:@"/System/Applications/"])fail(@"无法确认系统计算器，已停止。");
    if(!AXIsProcessTrusted())reply(@{@"code":@"AX_DENIED",@"error":@"系统未允许轻点按计算器的按键。请检查「辅助功能」并重开轻点。"});
    AXUIElementRef root=AXUIElementCreateApplication(app.processIdentifier);
    AXUIElementSetMessagingTimeout(root,.35);
    NSMutableDictionary *items=[NSMutableDictionary dictionary];
    id win=nil;
    for(int i=0;i<22;i++){
        if(app.active)win=attr(root,kAXFocusedWindowAttribute);
        if(win){
            [items removeAllObjects];
            calcFind((__bridge AXUIElementRef)win,items,0);
            if(items[@"StandardInputView"]&&items[@"Equals"])break;
        }
        [NSThread sleepForTimeInterval:.1];
    }
    if(!items[@"StandardInputView"]||!items[@"Equals"])fail(@"未识别到标准计算器，请切回基本模式后再试。");
    NSArray *start=calcDisplay(items[@"StandardInputView"]);
    if(!start.count)fail(@"无法核对计算器的显示区，操作已停止。");
    BOOL empty=start.count==1&&[start.firstObject isEqual:@"0"];
    NSString *last=req[@"previous"];
    BOOL ours=[last isKindOfClass:NSString.class]&&[start.lastObject isEqual:last];
    if(!empty&&!ours){
        NSString *v=start.lastObject;
        if(v.length&&v.length<=20&&[v rangeOfString:@"^-?[0-9]+(?:\\.[0-9]+)?$" options:NSRegularExpressionSearch].location!=NSNotFound)
            reply(@{@"occupied":@YES,@"current":v});
        fail(@"计算器中还有未完成的算式。请先确认并手动清零，轻点不会清除你的内容。");
    }
    if(!empty&&ours){
        id clear=items[@"AllClear"]?:items[@"Clear"];
        if(!clear||!app.active||AXUIElementPerformAction((__bridge AXUIElementRef)clear,kAXPressAction)!=kAXErrorSuccess)
            fail(@"没有找到可用的清零按键，已停止。");
        [NSThread sleepForTimeInterval:.17];
        if(![calcDisplay(items[@"StandardInputView"]).lastObject isEqual:@"0"])fail(@"当前显示没有归零，已停止。");
    }
    NSDictionary *ids=@{@"0":@"Zero",@"1":@"One",@"2":@"Two",@"3":@"Three",@"4":@"Four",@"5":@"Five",@"6":@"Six",@"7":@"Seven",@"8":@"Eight",@"9":@"Nine",@".":@"Decimal",@"+":@"Add",@"-":@"Subtract",@"*":@"Multiply",@"/":@"Divide",@"=":@"Equals"};
    NSMutableArray *keys=[NSMutableArray array];
    NSString *sequence=[expr stringByAppendingString:@"="];
    for(int i=0;i<sequence.length;i++){
        NSString *key=ids[[sequence substringWithRange:NSMakeRange(i,1)]];
        if(!key||!items[key])fail(@"找不到算式需要的按键，请切回标准计算器。");
        [keys addObject:key];
    }
    for(NSString *key in keys){
        if(!app.active||!CFEqual((__bridge CFTypeRef)win,(__bridge CFTypeRef)(attr(root,kAXFocusedWindowAttribute)?:[NSNull null])))fail(@"计算器焦点改变，已停止输入。");
        AXUIElementRef button=(__bridge AXUIElementRef)items[key];
        if(![attr(button,kAXRoleAttribute) isEqual:@"AXButton"]||AXUIElementPerformAction(button,kAXPressAction)!=kAXErrorSuccess)fail(@"计算器未响应，没有重复按键。");
        [NSThread sleepForTimeInterval:.055];
    }
    for(int i=0;i<12;i++){
        [NSThread sleepForTimeInterval:.09];
        NSArray *read=calcDisplay(items[@"StandardInputView"]);
        NSString *number=read.lastObject;
        if(number.length&&[number rangeOfString:@"^-?[0-9]+(?:\\.[0-9]+)?$" options:NSRegularExpressionSearch].location!=NSNotFound)
            reply(@{@"display":number,@"presses":@(keys.count)});
    }
    fail(@"已按下等号，但无法核对显示结果。没有写入文件。");
}
