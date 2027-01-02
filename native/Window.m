#import <Foundation/Foundation.h>
#import <AppKit/AppKit.h>
#import <ApplicationServices/ApplicationServices.h>
#import <ScreenCaptureKit/ScreenCaptureKit.h>
#import <Vision/Vision.h>
static void reply(id obj) __attribute__((noreturn));
static void reply(id obj){
    NSData *d=[NSJSONSerialization dataWithJSONObject:obj options:0 error:nil];
    [[NSFileHandle fileHandleWithStandardOutput] writeData:d];exit(0);
}
static void fail(NSString *s) __attribute__((noreturn));
static void fail(NSString *s){reply(@{@"error":s});}
static NSArray *visible(void){
    NSArray *wins=CFBridgingRelease(CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly|kCGWindowListExcludeDesktopElements,kCGNullWindowID));
    NSMutableArray *out=[NSMutableArray array];
    for(NSDictionary *win in wins){
        CGRect r;
        if([win[(id)kCGWindowLayer] intValue]!=0||!CGRectMakeWithDictionaryRepresentation((__bridge CFDictionaryRef)win[(id)kCGWindowBounds],&r)||r.size.width<110||r.size.height<70)continue;
        NSString *app=win[(id)kCGWindowOwnerName]?:@"";
        NSString *title=win[(id)kCGWindowName];
        [out addObject:@{@"id":[win[(id)kCGWindowNumber] stringValue],@"pid":win[(id)kCGWindowOwnerPID],@"app":app,@"name":title.length?title:app,@"x":@(r.origin.x),@"y":@(r.origin.y),@"w":@(r.size.width),@"h":@(r.size.height)}];
    }
    return out;
}

static void contentError(NSError *error){
    if([error.domain isEqual:SCStreamErrorDomain]&&error.code==SCStreamErrorUserDeclined)
        reply(@{@"code":@"SCREEN_DENIED",@"error":@"macOS 拒绝了这次窗口读取。如果「轻点」的录屏开关已打开，请退出并重开轻点后重试。"});
    fail(@"系统暂时无法读取窗口。请解锁电脑并稍后重试。");
}
// Verify on demand with the same framework that actually captures the selected window.
// During onboarding a verification returns only a boolean. No pixels are read here.
static void shareable(BOOL probe){
    [SCShareableContent getShareableContentExcludingDesktopWindows:YES onScreenWindowsOnly:YES completionHandler:^(SCShareableContent *content,NSError *err){
        if(!content||err)contentError(err);
        if(probe)reply(@{@"granted":@YES});
        NSMutableDictionary *ids=[NSMutableDictionary dictionary];
        for(SCWindow *w in content.windows)if(w.owningApplication)ids[@(w.windowID).stringValue]=@(w.owningApplication.processID);
        NSMutableArray *out=[NSMutableArray array];
        for(NSDictionary *row in visible())if([ids[row[@"id"]] isEqual:row[@"pid"]])[out addObject:row];
        reply(out);
    }];
    [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:12]];
    fail(@"系统未在 12 秒内返回可用窗口，请稍后重试。");
}

static void capture(NSDictionary *row){
    [SCShareableContent getShareableContentExcludingDesktopWindows:YES onScreenWindowsOnly:YES completionHandler:^(SCShareableContent *content,NSError *err){
        if(!content||err)contentError(err);
        for(SCWindow *w in content.windows){
            if(w.windowID!=[row[@"id"] intValue]||w.owningApplication.processID!=[row[@"pid"] intValue])continue;
            SCContentFilter *filter=[[SCContentFilter alloc]initWithDesktopIndependentWindow:w];
            SCStreamConfiguration *cfg=[SCStreamConfiguration new];
            // An external 1x display can leave the rest of a 1.5x surface empty.
            // Size for this window's own display, never the main screen's scale.
            double width=[row[@"w"] doubleValue], height=[row[@"h"] doubleValue];
            double scale=MIN(MIN(1.5,MAX(1.0,filter.pointPixelScale)),1440/MAX(width,height));
            cfg.scalesToFit=YES;cfg.captureResolution=SCCaptureResolutionBest;
            cfg.width=width*scale;cfg.height=height*scale;cfg.showsCursor=NO;cfg.ignoreShadowsSingleWindow=YES;
            [SCScreenshotManager captureImageWithFilter:filter configuration:cfg completionHandler:^(CGImageRef img,NSError *error){
                if(error)contentError(error);
                if(!img)fail(@"没有收到画面，可能是受保护的窗口。");
                NSBitmapImageRep *rep=[[NSBitmapImageRep alloc]initWithCGImage:img];
                NSData *data=[rep representationUsingType:NSBitmapImageFileTypeJPEG properties:@{NSImageCompressionFactor:@0.84}];
                if(!data.length)fail(@"未能读取窗口");
                NSMutableDictionary *result=[row mutableCopy];
                if([w.owningApplication.bundleIdentifier isEqual:@"org.blenderfoundation.blender"])result[@"workspaceBar"]=@YES;
                result[@"width"]=@(CGImageGetWidth(img));result[@"height"]=@(CGImageGetHeight(img));
                result[@"base64"]=[data base64EncodedStringWithOptions:0];reply(result);
            }];return;
        }fail(@"窗口已切换、关闭或最小化，请恢复目标窗口后重试。");
    }];
    [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:12]];
    fail(@"窗口读取超时");
}
static NSArray *ocr(NSString *encoded){
    NSData *data=[[NSData alloc]initWithBase64EncodedString:encoded options:0];
    VNRecognizeTextRequest *req=[VNRecognizeTextRequest new];
    req.recognitionLanguages=@[@"zh-Hans",@"en-US"];
    req.recognitionLevel=VNRequestTextRecognitionLevelAccurate;req.usesLanguageCorrection=YES;
    req.customWords=@[@"渠道",@"投流",@"广告消耗",@"保本",@"飞书",@"待办",@"成交额",@"实付",@"筛选",@"排序",@"转化率",@"看板",@"微信",@"复盘",@"选题"];
    VNImageRequestHandler *handler=[[VNImageRequestHandler alloc]initWithData:data options:@{}];
    if(![handler performRequests:@[req] error:nil])fail(@"无法识别本地文字");
    NSMutableArray *out=[NSMutableArray array];
    for(VNRecognizedTextObservation *r in req.results){
        NSString *txt=[r topCandidates:1].firstObject.string;
        if(txt.length&&[txt rangeOfCharacterFromSet:[NSCharacterSet characterSetWithRange:NSMakeRange(0x4e00,0x5200)]].location!=NSNotFound){
            txt=[txt stringByApplyingTransform:@"Traditional-Simplified" reverse:NO]?:txt;
        }
        if(txt.length)[out addObject:@{@"text":txt,@"x":@(CGRectGetMidX(r.boundingBox)),@"y":@(1-CGRectGetMidY(r.boundingBox))}];
        if(out.count>=200)break;
    }return out;
}
static id attr(AXUIElementRef e, CFStringRef key){
    CFTypeRef result=NULL;
    if(AXUIElementCopyAttributeValue(e,key,&result)!=kAXErrorSuccess)return nil;
    return CFBridgingRelease(result);
}

// Only inspect video links inside the focused, matching public search document.
// Never follow links from the page. Return an ID and title, not the full AX tree.
static BOOL approvedURL(NSURL *url,BOOL video){
    if(![url.scheme isEqual:@"https"]||url.user||url.password||url.port||url.fragment)return NO;
    if(video)return [url.host isEqual:@"www.bilibili.com"]&&!url.query&&
        [url.path rangeOfString:@"^/video/BV[A-Za-z0-9]{10}/?$" options:NSRegularExpressionSearch].location!=NSNotFound;
    if(![url.host isEqual:@"search.bilibili.com"]||![url.path isEqual:@"/all"])return NO;
    NSArray<NSURLQueryItem *> *items=[NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO].queryItems;
    return items.count==1&&[[items.firstObject name] isEqual:@"keyword"]&&[items.firstObject value].length>0;
}
static int verified=0;
static NSURL *elementURL(AXUIElementRef el){
    id u=attr(el,kAXURLAttribute)?:attr(el,kAXDocumentAttribute);
    if([u isKindOfClass:NSString.class])return [NSURL URLWithString:u];
    return [u isKindOfClass:NSURL.class]?u:nil;
}
static BOOL searchDocument(AXUIElementRef el,NSString *query){
    NSURL *url=elementURL(el);
    if(![url isKindOfClass:NSURL.class]||![url.scheme isEqual:@"https"]||![url.host isEqual:@"search.bilibili.com"]||![@[@"/all",@"/video"] containsObject:url.path])return NO;
    for(NSURLQueryItem *q in [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO].queryItems)
        if([q.name isEqual:@"keyword"]&&[[q.value stringByReplacingOccurrencesOfString:@"+" withString:@" "] isEqual:query])return YES;
    return NO;
}
static void scanTree(AXUIElementRef el,NSString *query,BOOL inside,NSMutableArray *out,int depth,int *left,CFTimeInterval until){
    if(--*left<=0||depth>42||out.count>=18||CFAbsoluteTimeGetCurrent()>until)return;
    NSString *role=attr(el,kAXRoleAttribute);
    if([role isEqual:@"AXWebArea"]){
        if(inside||!searchDocument(el,query))return;
        verified++;inside=YES;
    }
    if(inside&&[role isEqual:@"AXLink"]){
        NSURL *url=elementURL(el);
        if([url isKindOfClass:NSURL.class]&&[url.host isEqual:@"www.bilibili.com"]&&[url.path hasPrefix:@"/video/"]){
            NSString *bv=url.lastPathComponent;
            if([bv hasPrefix:@"BV"]&&bv.length==12){
                NSUInteger before=out.count;
                for(NSString *key in @[@"AXTitle",@"AXDescription"]){
                    NSString *t=attr(el,(__bridge CFStringRef)key);
                    if([t isKindOfClass:NSString.class]&&t.length>=4&&t.length<=150){[out addObject:@{@"title":t,@"bv":bv}];break;}
                }
                if(before==out.count)for(id child in attr(el,kAXChildrenAttribute)){
                    AXUIElementRef c=(__bridge AXUIElementRef)child;
                    if(![attr(c,kAXRoleAttribute) isEqual:@"AXStaticText"])continue;
                    NSString *t=attr(c,kAXValueAttribute);
                    if([t isKindOfClass:NSString.class]&&t.length>=4&&t.length<=150){[out addObject:@{@"title":t,@"bv":bv}];break;}
                }
            }
        }
        return;
    }
    if([role isEqual:@"AXRadioButton"]||[role isEqual:@"AXStaticText"]||[role isEqual:@"AXImage"]||[role isEqual:@"AXTextField"]||[role isEqual:@"AXButton"]||[role isEqual:@"AXToolbar"])return;
    for(id child in attr(el,kAXChildrenAttribute)){
        if(*left<=0||out.count>=18||CFAbsoluteTimeGetCurrent()>until)break;
        scanTree((__bridge AXUIElementRef)child,query,inside,out,depth+1,left,until);
    }
}
static void publicResults(NSDictionary *req){
    NSRunningApplication *app=[NSRunningApplication runningApplicationWithProcessIdentifier:[req[@"pid"] intValue]];
    if(!app||![@[@"com.google.Chrome",@"com.microsoft.edgemac",@"org.mozilla.firefox",@"com.apple.Safari"] containsObject:app.bundleIdentifier])reply(@{@"available":@NO});
    BOOL matched=NO;
    for(NSDictionary *row in visible())if([row[@"pid"] isEqual:req[@"pid"]]&&[row[@"name"] containsString:req[@"query"]]&&([row[@"name"] containsString:@"哔哩哔哩"]||[row[@"name"] containsString:@"bilibili"]))matched=YES;
    if(!AXIsProcessTrusted())reply(@{@"available":@NO,@"matched":@(matched)});
    AXUIElementRef browser=AXUIElementCreateApplication(app.processIdentifier);
    AXUIElementSetMessagingTimeout(browser,.25);
    NSMutableArray *rows=[NSMutableArray array];
    id win=attr(browser,kAXFocusedWindowAttribute)?:attr(browser,kAXMainWindowAttribute);
    if(matched){
        for(id item in attr(browser,kAXWindowsAttribute)){
           NSString *label=attr((__bridge AXUIElementRef)item,kAXTitleAttribute);
           if([label containsString:req[@"query"]]&&([label containsString:@"哔哩哔哩"]||[label containsString:@"bilibili"])){win=item;break;}
        }
    }
    int left=1300;
    if(win){
        scanTree((__bridge AXUIElementRef)win,req[@"query"],NO,rows,0,&left,CFAbsoluteTimeGetCurrent()+1.1);
    }
    CFRelease(browser);
    reply(@{@"available":@YES,@"rows":rows,@"matched":@(matched||verified>0)});
}

#import "Calculator.h"
// Raise only one uniquely named window of the already selected PID. The
// caller still verifies the CGWindowID, focus and pixels before any input.
static void raiseSelected(NSDictionary *row) {
    if (!AXIsProcessTrusted() || ![row[@"name"] length]) return;
    AXUIElementRef root=AXUIElementCreateApplication([row[@"pid"] intValue]);
    AXUIElementSetMessagingTimeout(root,.3);
    id chosen=nil;
    for(id el in attr(root,kAXWindowsAttribute)){
        if(![attr((__bridge AXUIElementRef)el,kAXTitleAttribute) isEqual:row[@"name"]])continue;
        if(chosen){chosen=nil;break;}
        chosen=el;
    }
    if(chosen){
        AXUIElementPerformAction((__bridge AXUIElementRef)chosen,kAXRaiseAction);
        AXUIElementSetAttributeValue(root,kAXFrontmostAttribute,kCFBooleanTrue);
    }
    CFRelease(root);
}

static void mouse(CGEventType type,CGPoint point){
    CGEventRef e=CGEventCreateMouseEvent(NULL,type,point,kCGMouseButtonLeft);
    if(!e)fail(@"无法生成鼠标操作");
    if(type!=kCGEventMouseMoved)CGEventSetIntegerValueField(e,kCGMouseEventClickState,1);
    CGEventPost(kCGHIDEventTap,e); CFRelease(e);
}
static void apply(NSDictionary *req, NSDictionary *row,NSRunningApplication *app){
    if(!AXIsProcessTrusted()||!app.active||![visible().firstObject[@"id"] isEqual:req[@"id"]]||![row[@"w"] isEqual:req[@"w"]]||![row[@"h"] isEqual:req[@"h"]])fail(@"目标焦点或尺寸改变，请检查辅助功能权限");
    double x=[req[@"x"] doubleValue],y=[req[@"y"] doubleValue];
    if(!(x>0&&x<1&&y>0&&y<1))fail(@"操作位置超出窗口");
    CGPoint p=CGPointMake([row[@"x"] doubleValue]+x*[row[@"w"] doubleValue],[row[@"y"] doubleValue]+y*[row[@"h"] doubleValue]);
    AXUIElementRef sys=AXUIElementCreateSystemWide(),el=NULL;
    pid_t owner=0;
    if(AXUIElementCopyElementAtPosition(sys,p.x,p.y,&el)!=kAXErrorSuccess||!el||AXUIElementGetPid(el,&owner)!=kAXErrorSuccess||owner!=app.processIdentifier)fail(@"目标被遮挡或无法确认应用，操作停止");
    NSString *act=req[@"action"];
    if([attr(el,kAXSubroleAttribute) isEqual:@"AXSecureTextField"])fail(@"不可操作密码框");
    if([act isEqual:@"type"]){
        NSString *text=req[@"text"];
        id current=attr(el,kAXValueAttribute);
        if([current isKindOfClass:NSString.class]&&[current length]>0)fail(@"输入框已有内容，已停止。请先清空或自行粘贴。");
        if(![@[@"AXTextField",@"AXTextArea",@"AXComboBox",@"AXSearchField"] containsObject:attr(el,kAXRoleAttribute)]||!text.length||text.length>400||[text rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location!=NSNotFound)fail(@"仅支持普通输入框，请改用复制");
        mouse(kCGEventLeftMouseDown,p);mouse(kCGEventLeftMouseUp,p);
        // Chrome may publish the focused AX node asynchronously under load.
        // Observe only the original field. Never click again or follow focus.
        BOOL focused=NO;
        for(int attempt=0;attempt<10;attempt++){
            [NSThread sleepForTimeInterval:.05];
            NSDictionary *top=visible().firstObject;
            if(!app.active||![top[@"id"] isEqual:req[@"id"]]||![top[@"pid"] isEqual:req[@"pid"]]||
               ![top[@"w"] isEqual:row[@"w"]]||![top[@"h"] isEqual:row[@"h"]]||
               ![top[@"name"] isEqual:row[@"name"]])break;
            if([attr(el,kAXFocusedAttribute) boolValue]){
                id activeField=attr(sys,kAXFocusedUIElementAttribute);
                focused=activeField&&CFEqual((__bridge CFTypeRef)activeField,el)&&![attr(el,kAXSubroleAttribute) isEqual:@"AXSecureTextField"];
                if(focused)break;
            }
        }
        if(!focused||!app.active||![attr(el,kAXFocusedAttribute) boolValue])fail(@"输入框焦点已变化，未写入文字");
        NSString *before=attr(el,kAXValueAttribute);
        if(![before isKindOfClass:NSString.class]||before.length)fail(@"无法确认输入框为空，请自行粘贴");
        Boolean editable=false;
        AXUIElementIsAttributeSettable(el,kAXValueAttribute,&editable);
        if(editable){
            if(AXUIElementSetAttributeValue(el,kAXValueAttribute,(__bridge CFTypeRef)text)!=kAXErrorSuccess)fail(@"未能确认写入，请检查输入框。没有重复操作。");
        }else [text enumerateSubstringsInRange:NSMakeRange(0,text.length) options:NSStringEnumerationByComposedCharacterSequences usingBlock:^(NSString *part,NSRange r,NSRange enclosing,BOOL *stop){
            if(!app.active||part.length>32||![attr(el,kAXFocusedAttribute) boolValue])fail(@"焦点或输入状态改变，已停止输入");
            UniChar chars[32];[part getCharacters:chars range:NSMakeRange(0,part.length)];
            for(int i=0;i<2;i++){
                CGEventRef key=CGEventCreateKeyboardEvent(NULL,0,i==0);
                CGEventKeyboardSetUnicodeString(key,part.length,chars);CGEventPost(kCGHIDEventTap,key);CFRelease(key);
            }
        }];
        for(int i=0;i<10;i++){
            if([attr(el,kAXValueAttribute) isEqual:text])reply(@{@"ok":@YES});
            [NSThread sleepForTimeInterval:.04];
        }
        fail(@"未能核对完整文字，请检查输入框。没有重复输入。");
    }else if([act isEqual:@"click"]){
        if([attr(el,kAXRoleAttribute) isEqual:@"AXButton"]){
            if(AXUIElementPerformAction(el,kAXPressAction)!=kAXErrorSuccess)fail(@"未能确认按钮响应，未重复点击，请检查窗口。");
        }else{
            mouse(kCGEventMouseMoved,p);
            // A canvas may not register a press until its hover event has
            // been processed. Never send the press after a focus change.
            [NSThread sleepForTimeInterval:.095];
            NSDictionary *top=visible().firstObject;
            CGEventRef probe=CGEventCreate(NULL);
            if(!probe)fail(@"无法核对指针位置。");
            CGPoint actual=CGEventGetLocation(probe);CFRelease(probe);
            if(!app.active||![top[@"id"] isEqual:req[@"id"]]||![top[@"pid"] isEqual:req[@"pid"]]||
               ![top[@"x"] isEqual:row[@"x"]]||![top[@"y"] isEqual:row[@"y"]]||
               ![top[@"w"] isEqual:row[@"w"]]||![top[@"h"] isEqual:row[@"h"]]||
               hypot(actual.x-p.x,actual.y-p.y)>3)fail(@"鼠标或窗口已经移动，未点击。");
            mouse(kCGEventLeftMouseDown,p);mouse(kCGEventLeftMouseUp,p);
        }
    }else if([act isEqual:@"scroll"]){
        mouse(kCGEventMouseMoved,p);
        [NSThread sleepForTimeInterval:.065];
        for (int tick=0;tick<3;tick++) {
            if(!app.active||![visible().firstObject[@"id"] isEqual:req[@"id"]])fail(@"窗口已切换，滚动停止");
            CGEventRef position=CGEventCreate(NULL);
            if(!position)fail(@"无法核对鼠标位置");
            CGPoint here=CGEventGetLocation(position);CFRelease(position);
            if(hypot(here.x-p.x,here.y-p.y)>12)fail(@"鼠标已接管，滚动停止");
            CGEventRef e=CGEventCreateScrollWheelEvent(NULL,kCGScrollEventUnitPixel,1,[req[@"direction"] isEqual:@"up"]?112:-112);
            CGEventSetLocation(e,p);CGEventPost(kCGHIDEventTap,e);CFRelease(e);
            [NSThread sleepForTimeInterval:.026];
        }
    }else fail(@"不支持的操作类型");
    reply(@{@"ok":@YES});
}
// Dedicated read-only channel. One base64 JPEG in, one array of labels out.
// Do not parse general window commands here or retain frame objects between reads.
static int liveOCR(void){
    const int capacity=3000002;
    char *line=malloc(capacity);
    if(!line)return 1;
    int status=0;
    while(fgets(line,capacity,stdin)){
        @autoreleasepool {
            size_t n=strlen(line);
            if(n<6||line[n-1]!='\n'||strncmp(line,"/9j/",4)){status=1;break;}
            NSString *frame=[[NSString alloc] initWithBytes:line length:n-1 encoding:NSASCIIStringEncoding];
            if(!frame){status=1;break;}
            NSData *json=[NSJSONSerialization dataWithJSONObject:ocr(frame) options:0 error:nil];
            if(!json||fwrite(json.bytes,1,json.length,stdout)!=json.length||fputc('\n',stdout)==EOF||fflush(stdout)){
                status=1;break;
            }
            memset(line,0,n);
        }
    }
    free(line);
    return status;
}
int main(int argc,const char *argv[]){ @autoreleasepool {
    if(argc==2&&!strcmp(argv[1],"--live-ocr"))return liveOCR();
    NSDictionary *req=[NSJSONSerialization JSONObjectWithData:NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile options:0 error:nil];
    NSString *cmd=req[@"cmd"];
    if([cmd isEqual:@"document-status"]){
        NSString *bundle=req[@"bundle"],*name=req[@"name"];
        if(![@[@"com.apple.TextEdit",@"com.kingsoft.wpsoffice.mac"] containsObject:bundle]||![name hasPrefix:@"轻点"])fail(@"未知文档");
        NSString *stem=name.stringByDeletingPathExtension;
        // A cold WPS launch can open an empty shell first, then load the
        // spreadsheet much later. Wait only for this receipt, never re-open.
        NSTimeInterval until=NSProcessInfo.processInfo.systemUptime+([bundle isEqual:@"com.kingsoft.wpsoffice.mac"]?11.0:4.5);
        while(NSProcessInfo.processInfo.systemUptime<until){
            for(NSDictionary *row in visible()){
                NSString *title=row[@"name"];
                if(![title isEqual:name]&&![title isEqual:stem]&&![title hasPrefix:[name stringByAppendingString:@" - "]]&&![title hasPrefix:[stem stringByAppendingString:@" - "]])continue;
                NSRunningApplication *a=[NSRunningApplication runningApplicationWithProcessIdentifier:[row[@"pid"] intValue]];
                if([a.bundleIdentifier isEqual:bundle])reply(@{@"visible":@YES});
            }
            [NSThread sleepForTimeInterval:.15];
        }
        reply(@{@"visible":@NO});
    }
    if([cmd isEqual:@"compute"])compute(req);
    if([cmd isEqual:@"public-results"])publicResults(req);
    if([cmd isEqual:@"catalog"]){
        NSMutableArray *found=[NSMutableArray array];
        for(NSString *bid in req[@"bundles"]){
            NSURL *u=[NSWorkspace.sharedWorkspace URLForApplicationWithBundleIdentifier:bid];
            NSString *p=u.URLByResolvingSymlinksInPath.path;
            if(([p hasPrefix:@"/Applications/"]||[p hasPrefix:@"/System/Applications/"]||[p hasPrefix:@"/System/Library/CoreServices/"]||[p hasPrefix:@"/System/Volumes/Preboot/Cryptexes/App/System/Applications/"])&&[p.pathExtension isEqual:@"app"])
                [found addObject:@{@"bundle":bid}];
        }
        reply(found);
    }
    if([cmd isEqual:@"launch"]){
        NSString *bid=req[@"bundle"];
        NSURL *u=[NSWorkspace.sharedWorkspace URLForApplicationWithBundleIdentifier:bid];
        NSString *p=u.URLByResolvingSymlinksInPath.path;
        if(![p.pathExtension isEqual:@"app"]||!([p hasPrefix:@"/Applications/"]||[p hasPrefix:@"/System/Applications/"]||[p hasPrefix:@"/System/Library/CoreServices/"]||[p hasPrefix:@"/System/Volumes/Preboot/Cryptexes/App/System/Applications/"])||![[NSBundle bundleWithURL:u].bundleIdentifier.lowercaseString isEqual:bid.lowercaseString])fail(@"未找到受支持的应用");
        NSWorkspaceOpenConfiguration *cfg=[NSWorkspaceOpenConfiguration configuration];
        cfg.activates=YES;cfg.createsNewApplicationInstance=NO;
        void (^complete)(NSRunningApplication *,NSError *)=^(NSRunningApplication *a,NSError *e){
            if(!a||e)fail(@"系统未能打开应用，请检查它是否已安装");
            reply(@{@"pid":@(a.processIdentifier)});
        };
        if(req[@"url"]){
            NSURL *url=[NSURL URLWithString:req[@"url"]];
            if(![@[@"com.google.Chrome",@"com.microsoft.edgemac",@"org.mozilla.firefox",@"com.apple.Safari"] containsObject:bid]||(!approvedURL(url,NO)&&!approvedURL(url,YES)))fail(@"不支持此浏览器请求");
            [NSWorkspace.sharedWorkspace openURLs:@[url] withApplicationAtURL:u configuration:cfg completionHandler:complete];
        }else [NSWorkspace.sharedWorkspace openApplicationAtURL:u configuration:cfg completionHandler:complete];
        [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:10]];
        fail(@"启动较慢，请稍后从窗口列表选择");
    }
    if([cmd isEqual:@"request-screen"]){
        BOOL allowed=CGPreflightScreenCaptureAccess()||CGRequestScreenCaptureAccess();
        reply(@{@"granted":@(allowed)});
    }
    if([cmd isEqual:@"check"])reply(@{@"screen":@(CGPreflightScreenCaptureAccess()),@"access":@(AXIsProcessTrusted())});
    if([cmd isEqual:@"ocr"])reply(ocr(req[@"base64"]));
    if([cmd isEqual:@"list"]||[cmd isEqual:@"verify-screen"])shareable([cmd isEqual:@"verify-screen"]);
    for(NSDictionary *row in visible()){
        if(![req[@"id"] isEqual:row[@"id"]]||![req[@"pid"] isEqual:row[@"pid"]])continue;
        NSRunningApplication *app=[NSRunningApplication runningApplicationWithProcessIdentifier:[row[@"pid"] intValue]];
        if(!app)break;
        if([cmd isEqual:@"info"])reply(row);
        if([cmd isEqual:@"activate"]){
            if(!app.active)[app activateWithOptions:0];
            for(int n=0;n<32;n++){
                if(n==4)raiseSelected(row);
                if(n==11&&!app.active&&[@[@"com.google.Chrome",@"com.kingsoft.wpsoffice.mac",@"com.apple.TextEdit",@"com.apple.calculator",@"com.tencent.xinWeChat",@"com.electron.lark"] containsObject:app.bundleIdentifier]){
                    NSWorkspaceOpenConfiguration *config=[NSWorkspaceOpenConfiguration configuration];
                    config.createsNewApplicationInstance=NO;config.activates=YES;
                    if(app.bundleURL)[NSWorkspace.sharedWorkspace openApplicationAtURL:app.bundleURL configuration:config completionHandler:^(NSRunningApplication *running,NSError *error){}];
                }
                if(app.active&&[visible().firstObject[@"id"] isEqual:row[@"id"]])break;
                [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.05]];
            }
            if(!app.active||![visible().firstObject[@"id"] isEqual:row[@"id"]])fail(!app.active?@"应用未获焦点。请切到对应软件后重试。":@"窗口顺序已变。请切到选定的窗口后重试。");
            reply(row);
        }
        if([cmd isEqual:@"capture"])capture(row);
        if([cmd isEqual:@"apply"])apply(req,row,app);
    }
    fail(@"窗口已关闭或被最小化，请重新选择窗口");
} }
