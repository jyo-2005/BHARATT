import { useState, useRef, useEffect } from "react";

import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Languages,
  Settings,
  Mic,
  Plus,
  Search,
  Bell,
  ChevronDown,
  ArrowUpRight,
  Clock,
  IndianRupee,
  Menu,
  X,
  Store,
  CircleHelp,
  Minus,
  Trash2,
  CheckCircle2,
  ShoppingCart,
} from "lucide-react";

import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct as deleteProductFromAPI,
  getOrders,
  createOrder,
} from "./services/api";
import "./App.css";

// --------------------------------------------------
// INITIAL PRODUCT CATALOGUE
// --------------------------------------------------

const initialProductCatalogue = [
  {
    id: 1,
    name: "Rice",
    category: "Grains",
    price: 60,
    unit: "kg",
    stock: 100,
    aliases: ["Biyyam"],
  },
  {
    id: 2,
    name: "Sunflower Oil",
    category: "Oil",
    price: 140,
    unit: "L",
    stock: 50,
    aliases: ["Sunflower", "Oil"],
  },
  {
    id: 3,
    name: "Sugar",
    category: "Essentials",
    price: 45,
    unit: "kg",
    stock: 80,
    aliases: ["Chakkera"],
  },
  {
    id: 4,
    name: "Toor Dal",
    category: "Pulses",
    price: 120,
    unit: "kg",
    stock: 60,
    aliases: ["Kandi Pappu", "Tor Dal", "Tur Dal"],
  },
  {
    id: 5,
    name: "Milk",
    category: "Dairy",
    price: 30,
    unit: "L",
    stock: 40,
    aliases: ["Paalu"],
  },
  {
    id: 6,
    name: "Salt",
    category: "Essentials",
    price: 20,
    unit: "kg",
    stock: 70,
    aliases: ["Uppu"],
  },
];

// --------------------------------------------------
// HELPER FUNCTIONS
// --------------------------------------------------

const normalizeUnit = (unit) => {
  const value = String(unit || "").toLowerCase().trim();

  if (
    [
      "kg",
      "kgs",
      "kilo",
      "kilos",
      "kilogram",
      "kilograms",
    ].includes(value)
  ) {
    return "kg";
  }

  if (
    [
      "l",
      "lt",
      "ltr",
      "litre",
      "litres",
      "liter",
      "liters",
    ].includes(value)
  ) {
    return "L";
  }

  return value;
};

const normalizeProduct = (product) => ({
  ...product,
  id: product.id,
  name: product.name || "",
  category: product.category || "Essentials",
  price: Number(product.price || 0),
  unit: normalizeUnit(product.unit || "kg"),
  aliases: Array.isArray(product.aliases)
    ? product.aliases
    : typeof product.aliases === "string"
      ? product.aliases.split(",").map((value) => value.trim()).filter(Boolean)
      : [],
});

const normalizeOrder = (order) => {
  const createdAt = order.created_at || order.createdAt || order.created_on;
  const createdDate = createdAt ? new Date(createdAt) : null;
  const validDate = createdDate && !Number.isNaN(createdDate.getTime());
  const orderItems = Array.isArray(order.items) ? order.items : [];
  const itemsText =
    typeof order.items === "string"
      ? order.items
      : orderItems.length
        ? orderItems
            .map((item) => {
              const itemName = item.product_name || item.name || "Product";
              return `${itemName} × ${item.quantity}`;
            })
            .join(", ")
        : order.item_summary || "—";
  const rawStatus = String(order.status || "Completed");
  const status = rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1).toLowerCase();

  return {
    id: order.order_number || (order.id ? `ORD-${order.id}` : "Order"),
    customer: order.customer_name || order.customer || "Walk-in Customer",
    items: itemsText,
    amount: Number(order.total_amount ?? order.amount ?? 0),
    status,
    date: validDate ? createdDate.toLocaleDateString("en-IN") : order.date || "",
    time: validDate
      ? createdDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
      : order.time || "",
    createdAt: validDate ? createdDate.toISOString() : createdAt || "",
    raw: order,
  };
};

const getResponseList = (response, key) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.[key])) return response[key];
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const languageCodes = {
  English: "en-IN",
  Telugu: "te-IN",
  Hindi: "hi-IN",
  Tamil: "ta-IN",
  Kannada: "kn-IN",
  Malayalam: "ml-IN",
};

// --------------------------------------------------
// MAIN APP
// --------------------------------------------------

function App() {
  // ------------------------------------------------
  // NAVIGATION
  // ------------------------------------------------

  const [activePage, setActivePage] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navigateTo = (page) => {
    setActivePage(page);
    setSidebarOpen(false);
  };

  const navigation = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "New Order", icon: ShoppingBag },
    { name: "Products", icon: Package },
    { name: "Languages", icon: Languages },
    { name: "Settings", icon: Settings },
    { name: "Help", icon: CircleHelp },
  ];

  // ------------------------------------------------
  // PRODUCT CATALOGUE
  // ------------------------------------------------

  const [productCatalogue, setProductCatalogue] = useState([]);
  const [productLoading, setProductLoading] = useState(true);
  const [productError, setProductError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [productCategory, setProductCategory] = useState("All");

  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const [productForm, setProductForm] = useState({
    name: "",
    category: "Essentials",
    price: "",
    unit: "kg",
    aliases: "",
  });

  // ------------------------------------------------
  // ORDER STATE
  // ------------------------------------------------

  const [orderItems, setOrderItems] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [billGenerated, setBillGenerated] = useState(false);

  const [orderMessage, setOrderMessage] = useState("");

  const totalAmount = orderItems.reduce(
    (total, item) =>
      total + Number(item.price) * Number(item.quantity),
    0
  );

  // ------------------------------------------------
  // COMPLETED ORDERS
  // ------------------------------------------------

  const [completedOrders, setCompletedOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [isGeneratingBill, setIsGeneratingBill] = useState(false);
  const [generatedOrder, setGeneratedOrder] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const loadDashboardData = async () => {
      const [productsResult, ordersResult] = await Promise.allSettled([
        getProducts(),
        getOrders(),
      ]);

      if (!isMounted) return;

      if (productsResult.status === "fulfilled") {
        const products = getResponseList(productsResult.value, "products");
        setProductCatalogue(products.map(normalizeProduct));
        setProductError("");
      } else {
        setProductError(
          productsResult.reason?.message || "Unable to load products from the server."
        );
      }
      setProductLoading(false);

      if (ordersResult.status === "fulfilled") {
        const orders = getResponseList(ordersResult.value, "orders");
        setCompletedOrders(orders.map(normalizeOrder));
        setOrdersError("");
      } else {
        setOrdersError(
          ordersResult.reason?.message || "Unable to load orders from the server."
        );
      }
      setOrdersLoading(false);
    };

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, []);

  // ------------------------------------------------
  // VOICE RECOGNITION
  // ------------------------------------------------

  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceError, setVoiceError] = useState("");

  const [language, setLanguage] = useState("English");
  const [selectedLanguage, setSelectedLanguage] =
    useState("en-IN");

  const recognitionRef = useRef(null);

  // ------------------------------------------------
  // SETTINGS
  // ------------------------------------------------

  const [storeName, setStoreName] = useState("BHARATT Store");
  const [ownerName, setOwnerName] = useState("");

  const [autoSpeakSummary, setAutoSpeakSummary] =
    useState(true);

  const [confirmBeforeBill, setConfirmBeforeBill] =
    useState(true);

  const [notificationsEnabled, setNotificationsEnabled] =
    useState(true);

  const [compactLayout, setCompactLayout] =
    useState(false);

  // ------------------------------------------------
  // HELP PAGE
  // ------------------------------------------------

  const [openHelpTopic, setOpenHelpTopic] = useState(-1);

  // ------------------------------------------------
  // DASHBOARD CALCULATIONS
  // ------------------------------------------------

  const dashboardTotalSales = completedOrders.reduce(
    (total, order) => total + Number(order.amount || 0),
    0
  );

  const dashboardTotalOrders = completedOrders.length;

  const dashboardPendingOrders = completedOrders.filter(
    (order) => order.status === "Pending"
  ).length;

  const recentOrders = completedOrders.slice(0, 5);

  // ------------------------------------------------
  // PRODUCT MANAGEMENT
  // ------------------------------------------------

  const resetProductForm = () => {
    setProductForm({
      name: "",
      category: "Essentials",
      price: "",
      unit: "kg",
      aliases: "",
    });

    setEditingProduct(null);
    setShowProductForm(false);
  };

  const openAddProductForm = () => {
    resetProductForm();
    setShowProductForm(true);
  };

  const openEditProductForm = (product) => {
    setEditingProduct(product);

    setProductForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      unit: normalizeUnit(product.unit),
      aliases: (product.aliases || []).join(", "),
    });

    setShowProductForm(true);
  };

  const saveProduct = async (event) => {
    event.preventDefault();

    const name = productForm.name.trim();
    const category = productForm.category.trim();
    const price = Number(productForm.price);
    const unit = normalizeUnit(productForm.unit);

    if (!name || !category || !Number.isFinite(price) || price <= 0) {
      window.alert("Please enter valid product details.");
      return;
    }

    const aliases = productForm.aliases
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    const productPayload = { name, category, price, unit, aliases };
    setProductError("");

    try {
      if (editingProduct) {
        const response = await updateProduct(editingProduct.id, productPayload);
        const savedProduct = normalizeProduct({
          ...editingProduct,
          ...productPayload,
          ...(response?.product || response || {}),
        });

        setProductCatalogue((items) =>
          items.map((item) => item.id === editingProduct.id ? savedProduct : item)
        );
        setOrderItems((items) =>
          items.map((item) =>
            item.id === editingProduct.id ? { ...item, ...savedProduct } : item
          )
        );
      } else {
        const response = await createProduct(productPayload);
        const savedProduct = normalizeProduct({
          ...productPayload,
          ...(response?.product || response || {}),
        });

        if (savedProduct.id == null) {
          throw new Error(
            "The server saved the product but did not return its ID. Refresh the Products page."
          );
        }
        setProductCatalogue((items) => [...items, savedProduct]);
      }

      setBillGenerated(false);
      setGeneratedOrder(null);
      setOrderMessage("");
      resetProductForm();
    } catch (error) {
      console.error("Product save error:", error);
      setProductError(error.message || "Unable to save the product. Please try again.");
    }
  };

  const deleteProduct = async (product) => {
    if (orderItems.some((item) => item.id === product.id)) {
      window.alert(
        "This product is in the current order. Remove it from the order first."
      );
      return;
    }

    if (!window.confirm(`Delete ${product.name}?`)) return;

    setProductError("");
    try {
      await deleteProductFromAPI(product.id);
      setProductCatalogue((items) =>
        items.filter((item) => item.id !== product.id)
      );
    } catch (error) {
      console.error("Product delete error:", error);
      setProductError(error.message || "Unable to delete the product. Please try again.");
    }
  };

  const productCategories = [
    "All",
    ...new Set(productCatalogue.map((item) => item.category)),
  ];

  const filteredProducts = productCatalogue.filter((product) => {
    const query = searchQuery.trim().toLowerCase();

    const matchesSearch =
      !query ||
      product.name.toLowerCase().includes(query) ||
      (product.aliases || []).some((alias) =>
        alias.toLowerCase().includes(query)
      );

    const matchesCategory =
      productCategory === "All" ||
      product.category === productCategory;

    return matchesSearch && matchesCategory;
  });

  // ------------------------------------------------
  // ORDER MANAGEMENT
  // ------------------------------------------------

  const addProduct = (product) => {
    setBillGenerated(false);
    setGeneratedOrder(null);
    setOrderMessage("");

    setOrderItems((currentItems) => {
      const existing = currentItems.find(
        (item) => item.id === product.id
      );

      if (existing) {
        return currentItems.map((item) =>
          item.id === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
              }
            : item
        );
      }

      return [
        ...currentItems,
        {
          ...product,
          quantity: 1,
        },
      ];
    });
  };

  const changeQuantity = (id, change) => {
    setBillGenerated(false);
    setGeneratedOrder(null);
    setOrderMessage("");

    setOrderItems((currentItems) =>
      currentItems
        .map((item) =>
          item.id === id
            ? {
                ...item,
                quantity: item.quantity + change,
              }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeProduct = (id) => {
    setBillGenerated(false);
    setGeneratedOrder(null);
    setOrderMessage("");

    setOrderItems((currentItems) =>
      currentItems.filter((item) => item.id !== id)
    );
  };

  // ------------------------------------------------
  // GENERATE BILL
  // ------------------------------------------------

  const generateBill = async () => {
    if (orderItems.length === 0) {
      setOrderMessage("Please add at least one product.");
      return;
    }

    if (billGenerated || isGeneratingBill) return;

    if (
      confirmBeforeBill &&
      !window.confirm("Generate the bill for this order?")
    ) {
      return;
    }

    setIsGeneratingBill(true);
    setOrderMessage("");

    try {
      const payload = {
        customer_name: customerName.trim() || "Walk-in Customer",
        items: orderItems.map((item) => ({
          product_id: item.id,
          quantity: Number(item.quantity),
        })),
      };

      const response = await createOrder(payload);
      const savedOrder = response?.order || response?.data || response;

      if (
        !savedOrder ||
        (savedOrder.id == null && !savedOrder.order_number)
      ) {
        throw new Error(
          "The server response did not include the saved order ID. Check the orders API response."
        );
      }

      const dashboardOrder = normalizeOrder(savedOrder);
      setCompletedOrders((previousOrders) => [dashboardOrder, ...previousOrders]);
      setGeneratedOrder(dashboardOrder);
      setBillGenerated(true);
      setOrdersError("");
      setOrderMessage(
        "Bill generated successfully. Order saved to the database and Dashboard."
      );
    } catch (error) {
      console.error("Order creation error:", error);
      setOrderMessage(
        error.message ||
          "Unable to generate the bill. Please check the backend connection and try again."
      );
    } finally {
      setIsGeneratingBill(false);
    }
  };

  // ------------------------------------------------
  // VOICE ORDER ANNOUNCEMENT
  // ------------------------------------------------

  const speakOrderSummary = async (items) => {
    try {
      setVoiceError("");

      const languageCode = languageCodes[language] || "en-IN";

      const total = items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );

      let announcement = "";

      if (language === "Telugu") {
        const teluguProducts = {
          Rice: "బియ్యం",
          Sugar: "చక్కెర",
          Milk: "పాలు",
          Salt: "ఉప్పు",
          "Toor Dal": "కందిపప్పు",
          "Sunflower Oil": "సన్ ఫ్లవర్ ఆయిల్",
        };

        const itemDescriptions = items.map((item) => {
          const productName =
            teluguProducts[item.name] || item.name;

          const unit =
            normalizeUnit(item.unit) === "kg"
              ? "కిలోలు"
              : "లీటర్లు";

          const itemTotal = item.price * item.quantity;

          return `${productName} ${item.quantity} ${unit}, ధర ${itemTotal} రూపాయలు`;
        });

        announcement =
          `మీరు ${itemDescriptions.join(". ")} ఆర్డర్ చేశారు. ` +
          `మీ మొత్తం బిల్లు ${total} రూపాయలు.`;
      } else if (language === "Hindi") {
        const hindiProducts = {
          Rice: "चावल",
          Sugar: "चीनी",
          Milk: "दूध",
          Salt: "नमक",
          "Toor Dal": "अरहर दाल",
          "Sunflower Oil": "सूरजमुखी का तेल",
        };

        const itemDescriptions = items.map((item) => {
          const productName =
            hindiProducts[item.name] || item.name;

          const unit =
            normalizeUnit(item.unit) === "kg"
              ? "किलो"
              : "लीटर";

          const itemTotal = item.price * item.quantity;

          return `${productName} ${item.quantity} ${unit}, कीमत ${itemTotal} रुपये`;
        });

        announcement =
          `आपने ${itemDescriptions.join(". ")} का ऑर्डर दिया है। ` +
          `आपका कुल बिल ${total} रुपये है।`;
      } else if (language === "Tamil") {
        const tamilProducts = {
          Rice: "அரிசி",
          Sugar: "சர்க்கரை",
          Milk: "பால்",
          Salt: "உப்பு",
          "Toor Dal": "துவரம் பருப்பு",
          "Sunflower Oil": "சூரியகாந்தி எண்ணெய்",
        };

        const itemDescriptions = items.map((item) => {
          const productName =
            tamilProducts[item.name] || item.name;

          const unit =
            normalizeUnit(item.unit) === "kg"
              ? "கிலோ"
              : "லிட்டர்";

          const itemTotal = item.price * item.quantity;

          return `${productName} ${item.quantity} ${unit}, விலை ${itemTotal} ரூபாய்`;
        });

        announcement =
          `நீங்கள் ${itemDescriptions.join(". ")} ஆர்டர் செய்துள்ளீர்கள். ` +
          `உங்கள் மொத்த பில் ${total} ரூபாய்.`;
      } else if (language === "Kannada") {
        const kannadaProducts = {
          Rice: "ಅಕ್ಕಿ",
          Sugar: "ಸಕ್ಕರೆ",
          Milk: "ಹಾಲು",
          Salt: "ಉಪ್ಪು",
          "Toor Dal": "ತೊಗರಿ ಬೇಳೆ",
          "Sunflower Oil": "ಸೂರ್ಯಕಾಂತಿ ಎಣ್ಣೆ",
        };

        const itemDescriptions = items.map((item) => {
          const productName =
            kannadaProducts[item.name] || item.name;

          const unit =
            normalizeUnit(item.unit) === "kg"
              ? "ಕಿಲೋ"
              : "ಲೀಟರ್";

          const itemTotal = item.price * item.quantity;

          return `${productName} ${item.quantity} ${unit}, ಬೆಲೆ ${itemTotal} ರೂಪಾಯಿ`;
        });

        announcement =
          `ನೀವು ${itemDescriptions.join(". ")} ಆರ್ಡರ್ ಮಾಡಿದ್ದೀರಿ. ` +
          `ನಿಮ್ಮ ಒಟ್ಟು ಬಿಲ್ ${total} ರೂಪಾಯಿ.`;
      } else if (language === "Malayalam") {
        const malayalamProducts = {
          Rice: "അരി",
          Sugar: "പഞ്ചസാര",
          Milk: "പാൽ",
          Salt: "ഉപ്പ്",
          "Toor Dal": "തുവരപ്പരിപ്പ്",
          "Sunflower Oil": "സൂര്യകാന്തി എണ്ണ",
        };

        const itemDescriptions = items.map((item) => {
          const productName =
            malayalamProducts[item.name] || item.name;

          const unit =
            normalizeUnit(item.unit) === "kg"
              ? "കിലോ"
              : "ലിറ്റർ";

          const itemTotal = item.price * item.quantity;

          return `${productName} ${item.quantity} ${unit}, വില ${itemTotal} രൂപ`;
        });

        announcement =
          `നിങ്ങൾ ${itemDescriptions.join(". ")} ഓർഡർ ചെയ്തു. ` +
          `നിങ്ങളുടെ ആകെ ബിൽ ${total} രൂപയാണ്.`;
      } else {
        const itemDescriptions = items.map((item) => {
          const unit =
            normalizeUnit(item.unit) === "kg"
              ? "kilograms"
              : "litres";

          const itemTotal = item.price * item.quantity;

          return `${item.quantity} ${unit} of ${item.name}, price ${itemTotal} rupees`;
        });

        announcement =
          `You ordered ${itemDescriptions.join(". ")}. ` +
          `Your total bill is ${total} rupees.`;
      }

      const response = await fetch(
        "http://127.0.0.1:8000/api/speak",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: announcement,
            language_code: languageCode,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Speech generation failed"
        );
      }

      if (!data.audio_base64) {
        throw new Error("No audio was returned by the server.");
      }

      const audio = new Audio(
        `data:audio/mpeg;base64,${data.audio_base64}`
      );

      await audio.play();
    } catch (error) {
      console.error("Voice announcement error:", error);

      setVoiceError(
        error.message || "Unable to play announcement."
      );
    }
  };

  // ------------------------------------------------
  // VOICE ORDER PROCESSING
  // ------------------------------------------------

  const processVoiceOrder = (transcript) => {
    let text = transcript
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

    // Telugu conversion
    if (language === "Telugu") {
      const conversions = [
        [/రెండు/g, "two"],
        [/మూడు/g, "three"],
        [/నాలుగు/g, "four"],
        [/ఐదు/g, "five"],
        [/ఆరు/g, "six"],
        [/ఏడు/g, "seven"],
        [/ఎనిమిది/g, "eight"],
        [/తొమ్మిది/g, "nine"],
        [/పది/g, "ten"],
        [/ఒకటి|ఒక/g, "one"],
        [/కిలోగ్రాములు|కిలోగ్రామ్|కిలోలు|కిలోల|కిలో/g, "kg"],
        [/లీటర్లు|లీటర్|లీటరు|లీటర్ల/g, "litre"],
        [/బియ్యం/g, "rice"],
        [/చక్కెర|పంచదార/g, "sugar"],
        [/పాలు/g, "milk"],
        [/ఉప్పు/g, "salt"],
        [/కందిపప్పు|కంది పప్పు/g, "kandi pappu"],
        [/సన్‌ఫ్లవర్ ఆయిల్|సన్ ఫ్లవర్ ఆయిల్/g, "sunflower oil"],
      ];

      conversions.forEach(([pattern, replacement]) => {
        text = text.replace(pattern, replacement);
      });
    }

    // Hindi conversion
    if (language === "Hindi") {
      const conversions = [
        [/दो/g, "two"],
        [/तीन/g, "three"],
        [/चार/g, "four"],
        [/पांच|पाँच/g, "five"],
        [/छह|छः/g, "six"],
        [/सात/g, "seven"],
        [/आठ/g, "eight"],
        [/नौ/g, "nine"],
        [/दस/g, "ten"],
        [/एक/g, "one"],
        [/किलोग्राम|किलो그램|किलो/g, "kg"],
        [/लीटर|लीटर्स/g, "litre"],
        [/चावल/g, "rice"],
        [/चीनी|शक्कर/g, "sugar"],
        [/दूध/g, "milk"],
        [/नमक/g, "salt"],
        [/अरहर दाल|तुअर दाल|तूर दाल/g, "kandi pappu"],
        [/सूरजमुखी का तेल|सूरजमुखी तेल|सनफ्लावर ऑयल/g, "sunflower oil"],
      ];

      conversions.forEach(([pattern, replacement]) => {
        text = text.replace(pattern, replacement);
      });
    }

    // Tamil conversion
    if (language === "Tamil") {
      const conversions = [
        [/இரண்டு|ரெண்டு/g, "two"],
        [/மூன்று|மூணு/g, "three"],
        [/நான்கு|நாலு/g, "four"],
        [/ஐந்து|அஞ்சு/g, "five"],
        [/ஆறு/g, "six"],
        [/ஏழு/g, "seven"],
        [/எட்டு/g, "eight"],
        [/ஒன்பது/g, "nine"],
        [/பத்து/g, "ten"],
        [/ஒன்று|ஒரு/g, "one"],
        [/கிலோகிராம்கள்|கிலோகிராம்|கிலோ கிராம்|கிலோ/g, "kg"],
        [/லிட்டர்கள்|லிட்டர்|லீட்டர்|லீட்டர்கள்/g, "litre"],
        [/அரிசி/g, "rice"],
        [/சர்க்கரை|சீனி/g, "sugar"],
        [/பால்/g, "milk"],
        [/உப்பு/g, "salt"],
        [/துவரம் பருப்பு|துவரம்பருப்பு/g, "kandi pappu"],
        [/சூரியகாந்தி எண்ணெய்/g, "sunflower oil"],
      ];

      conversions.forEach(([pattern, replacement]) => {
        text = text.replace(pattern, replacement);
      });
    }

    // Kannada conversion
    if (language === "Kannada") {
      const conversions = [
        [/ಎರಡು|ರಡು/g, "two"],
        [/ಮೂರು|ಮೂರ್/g, "three"],
        [/ನಾಲ್ಕು/g, "four"],
        [/ಐದು/g, "five"],
        [/ಆರು/g, "six"],
        [/ಏಳು/g, "seven"],
        [/ಎಂಟು/g, "eight"],
        [/ಒಂಬತ್ತು/g, "nine"],
        [/ಹತ್ತು/g, "ten"],
        [/ಒಂದು|ಒಂದ/g, "one"],
        [/ಕಿಲೋಗ್ರಾಂಗಳು|ಕಿಲೋಗ್ರಾಂ|ಕಿಲೋ ಗ್ರಾಂ|ಕಿಲೋಗಳು|ಕಿಲೋ/g, "kg"],
        [/ಲೀಟರ್‌ಗಳು|ಲೀಟರುಗಳು|ಲೀಟರ್|ಲಿಟರ್/g, "litre"],
        [/ಅಕ್ಕಿ/g, "rice"],
        [/ಸಕ್ಕರೆ/g, "sugar"],
        [/ಹಾಲು/g, "milk"],
        [/ಉಪ್ಪು/g, "salt"],
        [/ತೊಗರಿ ಬೇಳೆ|ತೊಗರಿಬೇಳೆ/g, "kandi pappu"],
        [/ಸೂರ್ಯಕಾಂತಿ ಎಣ್ಣೆ/g, "sunflower oil"],
      ];

      conversions.forEach(([pattern, replacement]) => {
        text = text.replace(pattern, replacement);
      });
    }

    // Malayalam conversion
    if (language === "Malayalam") {
      const conversions = [
        [/രണ്ട്/g, "two"],
        [/മൂന്ന്/g, "three"],
        [/നാല്|നാലു/g, "four"],
        [/അഞ്ച്/g, "five"],
        [/ആറ്/g, "six"],
        [/ഏഴ്/g, "seven"],
        [/എട്ട്/g, "eight"],
        [/ഒമ്പത്/g, "nine"],
        [/പത്ത്/g, "ten"],
        [/ഒന്ന്|ഒരു/g, "one"],
        [/കിലോഗ്രാം|കിലോ ഗ്രാം|കിലോ/g, "kg"],
        [/ലിറ്ററുകൾ|ലിറ്റർ/g, "litre"],
        [/അരി/g, "rice"],
        [/പഞ്ചസാര/g, "sugar"],
        [/പാൽ/g, "milk"],
        [/ഉപ്പ്/g, "salt"],
        [/തുവരപ്പരിപ്പ്|തുവര പരിപ്പ്/g, "kandi pappu"],
        [/സൂര്യകാന്തി എണ്ണ/g, "sunflower oil"],
      ];

      conversions.forEach(([pattern, replacement]) => {
        text = text.replace(pattern, replacement);
      });
    }

    console.log("Original transcript:", transcript);
    console.log("Converted transcript:", text);

    const numberWords = {
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
      seven: 7,
      eight: 8,
      nine: 9,
      ten: 10,
    };

    const detectedItems = [];
    const errors = [];

    productCatalogue.forEach((product) => {
      const names = [
        product.name,
        ...(product.aliases || []),
      ];

      let matchedIndex = -1;

      for (const name of names) {
        const alias = name
          .toLowerCase()
          .replace(/\s+/g, " ")
          .trim();

        const index = text.indexOf(alias);

        if (index !== -1) {
          matchedIndex = index;
          break;
        }
      }

      if (matchedIndex === -1) return;

      const precedingText = text.slice(0, matchedIndex);

      const quantityPattern =
        /(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s*(kg|kgs|kilo|kilos|kilogram|kilograms|l|lt|ltr|litre|litres|liter|liters)?\s*(?:of\s*)?$/i;

      const quantityMatch = precedingText.match(quantityPattern);

      const hasExplicitQuantity =
        /(\d|one|two|three|four|five|six|seven|eight|nine|ten)/i.test(
          precedingText
        );

      if (!quantityMatch && hasExplicitQuantity) {
        errors.push(
          `Could not understand quantity for ${product.name}`
        );
        return;
      }

      const quantityText = quantityMatch
        ? quantityMatch[1].toLowerCase()
        : "1";

      const quantity =
        numberWords[quantityText] || Number(quantityText);

      const spokenUnit = quantityMatch?.[2];

      if (!Number.isFinite(quantity) || quantity <= 0) {
        errors.push(`Invalid quantity for ${product.name}`);
        return;
      }

      if (spokenUnit) {
        const normalizedSpokenUnit = normalizeUnit(spokenUnit);
        const normalizedProductUnit = normalizeUnit(product.unit);

        if (normalizedSpokenUnit !== normalizedProductUnit) {
          errors.push(
            `Please check the unit for ${product.name}`
          );
          return;
        }
      }

      detectedItems.push({
        ...product,
        quantity,
      });
    });

    if (detectedItems.length === 0) {
      setVoiceError(
        errors.length > 0
          ? errors.join(". ")
          : "No matching products found. Please try speaking clearly."
      );
      return;
    }

    const updatedItems = [...orderItems];

    detectedItems.forEach((newItem) => {
      const existingIndex = updatedItems.findIndex(
        (item) => item.id === newItem.id
      );

      if (existingIndex !== -1) {
        updatedItems[existingIndex] = {
          ...updatedItems[existingIndex],
          quantity:
            updatedItems[existingIndex].quantity +
            newItem.quantity,
        };
      } else {
        updatedItems.push(newItem);
      }
    });

    setOrderItems(updatedItems);
    setBillGenerated(false);
    setGeneratedOrder(null);

    setOrderMessage(
      "Voice order added. Please review the items."
    );

    setVoiceError("");

    if (autoSpeakSummary) {
      speakOrderSummary(updatedItems);
    }
  };

  // ------------------------------------------------
  // CANCEL ORDER
  // ------------------------------------------------

  const cancelOrder = () => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this order?"
    );

    if (!confirmed) return;

    setCustomerName("");
    setOrderItems([]);
    setOrderMessage("Order cancelled successfully.");
    setBillGenerated(false);
    setGeneratedOrder(null);
    setVoiceTranscript("");
    setVoiceError("");

    window.speechSynthesis?.cancel();

    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }

    setIsListening(false);
  };

  // ------------------------------------------------
  // START VOICE RECOGNITION
  // ------------------------------------------------

  const startVoiceRecognition = () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError(
        "Speech recognition is not supported in this browser. Please use Google Chrome."
      );
      return;
    }

    setVoiceError("");
    setVoiceTranscript("");

    const recognition = new SpeechRecognition();

    recognition.lang = languageCodes[language] || "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;

      setVoiceTranscript(transcript);
      processVoiceOrder(transcript);
    };

    recognition.onerror = (event) => {
      setIsListening(false);

      const messages = {
        "not-allowed":
          "Microphone permission denied. Please allow microphone access.",
        "no-speech":
          "No speech detected. Please try speaking again.",
        network:
          "Network error occurred during speech recognition.",
        "audio-capture":
          "No microphone was detected.",
        aborted:
          "Voice recognition was stopped.",
      };

      setVoiceError(
        messages[event.error] ||
          `Voice recognition error: ${event.error}`
      );
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch (error) {
      console.error(error);
      setIsListening(false);
      setVoiceError(
        "Unable to start the microphone. Please try again."
      );
    }
  };

  const stopVoiceRecognition = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  };

  // ------------------------------------------------
  // LANGUAGE SELECTOR
  // ------------------------------------------------

  const changeLanguage = (code) => {
    setSelectedLanguage(code);

    const selectedName = Object.keys(languageCodes).find(
      (name) => languageCodes[name] === code
    );

    if (selectedName) {
      setLanguage(selectedName);
    }
  };

  // ------------------------------------------------
  // MAIN JSX
  // ------------------------------------------------

  return (
    <div className="app-layout">
      {/* SIDEBAR */}

      <aside
        className={`sidebar ${
          sidebarOpen ? "sidebar-open" : ""
        }`}
      >
        <div className="brand">
          <div className="brand-icon">
            <Store size={23} />
          </div>

          <div>
            <h2>BHARATT</h2>
            <span>Voice-first retail assistant</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="store-profile">
          <div className="store-avatar">K</div>

          <div className="store-details">
            <strong>{storeName}</strong>
            <span>{ownerName}</span>
          </div>

          <ChevronDown size={16} />
        </div>

        <p className="nav-heading">MAIN MENU</p>

        <nav className="navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${
                  activePage === item.name ? "active" : ""
                }`}
                onClick={() => navigateTo(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            className={`nav-item ${
              activePage === "Settings" ? "active" : ""
            }`}
            onClick={() => navigateTo("Settings")}
          >
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div className="help-card">
            <CircleHelp size={21} />
            <strong>Need help?</strong>
            <p>Learn how to use BHARATT.</p>

            <button onClick={() => navigateTo("Help")}>
              Get support
            </button>
          </div>

          <div className="sidebar-footer">
            <span className="online-dot"></span>
            Prototype version 1.0
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* MAIN CONTENT */}

      <main className="main-content">
        {/* TOPBAR */}

        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>

            <div>
              <span className="breadcrumb">Workspace /</span>
              <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="language-control">
              <Languages size={17} />

              <select
                value={selectedLanguage}
                onChange={(event) =>
                  changeLanguage(event.target.value)
                }
                aria-label="Select language"
              >
                <option value="en-IN">English</option>
                <option value="te-IN">Telugu</option>
                <option value="hi-IN">Hindi</option>
                <option value="ta-IN">Tamil</option>
                <option value="kn-IN">Kannada</option>
                <option value="ml-IN">Malayalam</option>
              </select>
            </div>

            <button
              className="notification-button"
              aria-label="Notifications"
            >
              <Bell size={19} />
              {notificationsEnabled && <span></span>}
            </button>

            <div className="profile-avatar">EK</div>
          </div>
        </header>

        <div
          className={`page-container ${
            compactLayout ? "compact-workspace" : ""
          }`}
        >
          {/* ==========================================
              DASHBOARD
          ========================================== */}

          {activePage === "Dashboard" && (
            <>
              <section className="welcome-section">
                <div>
                  <span className="welcome-label">
                    STORE OVERVIEW
                  </span>

                  <h1>Good morning!</h1>

                  <p>
                    Welcome back. Here's what's happening at your
                    store today.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => navigateTo("New Order")}
                >
                  <Plus size={19} />
                  New Order
                </button>
              </section>

              <section className="voice-banner">
                <div className="voice-banner-content">
                  <span className="banner-label">
                    SMARTER STORE MANAGEMENT
                  </span>

                  <h2>Let your voice do the work.</h2>

                  <p>
                    Take customer orders naturally. Speak in your
                    preferred language and let BHARATT prepare the
                    order.
                  </p>

                  <button
                    className="voice-banner-button"
                    onClick={() => navigateTo("New Order")}
                  >
                    <Mic size={18} />
                    Start Voice Order
                  </button>
                </div>

                <div className="voice-illustration">
                  <div className="voice-circle">
                    <Mic size={38} />
                  </div>

                  <div className="wave-bars">
                    {[20, 34, 48, 28, 55, 36, 22].map(
                      (height, index) => (
                        <span
                          key={index}
                          style={{ height: `${height}px` }}
                        />
                      )
                    )}
                  </div>

                  <span className="voice-caption">
                    Your voice, your language
                  </span>
                </div>
              </section>

              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total Sales</span>

                    <div className="stat-icon green">
                      <IndianRupee size={20} />
                    </div>
                  </div>

                  <h2>
                    ₹
                    {dashboardTotalSales.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </h2>

                  <span className="stat-note">
                    Total value of generated orders
                  </span>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total Orders</span>

                    <div className="stat-icon blue">
                      <ShoppingBag size={20} />
                    </div>
                  </div>

                  <h2>{dashboardTotalOrders}</h2>

                  <span className="stat-note">
                    Orders generated
                  </span>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Products</span>

                    <div className="stat-icon orange">
                      <Package size={20} />
                    </div>
                  </div>

                  <h2>{productCatalogue.length}</h2>

                  <span className="stat-note">
                    Products in your catalogue
                  </span>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Pending Orders</span>

                    <div className="stat-icon purple">
                      <Clock size={20} />
                    </div>
                  </div>

                  <h2>
                    {String(dashboardPendingOrders).padStart(2, "0")}
                  </h2>

                  <span className="stat-note">
                    Orders awaiting completion
                  </span>
                </div>
              </section>

              <section className="orders-section">
                <div className="section-heading">
                  <div>
                    <h2>Recent Orders</h2>
                    <p>
                      Keep track of your latest customer orders.
                    </p>
                  </div>

                  <button
                    className="text-button"
                    onClick={() => navigateTo("New Order")}
                  >
                    Create order <ArrowUpRight size={16} />
                  </button>
                </div>

                {ordersLoading && (
                  <p className="orders-empty">Loading orders from database...</p>
                )}
                {ordersError && (
                  <p className="voice-error">{ordersError}</p>
                )}

                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>ORDER ID</th>
                        <th>CUSTOMER</th>
                        <th>ITEMS</th>
                        <th>AMOUNT</th>
                        <th>STATUS</th>
                        <th>TIME</th>
                      </tr>
                    </thead>

                    <tbody>
                      {recentOrders.length === 0 ? (
                        <tr>
                          <td
                            colSpan="6"
                            className="orders-empty"
                          >
                            No orders yet. Generate your first bill
                            to see it here.
                          </td>
                        </tr>
                      ) : (
                        recentOrders.map((order) => (
                          <tr key={order.id}>
                            <td className="order-id">
                              {order.id}
                            </td>

                            <td>{order.customer}</td>

                            <td>{order.items}</td>

                            <td className="amount">
                              ₹
                              {Number(
                                order.amount || 0
                              ).toFixed(2)}
                            </td>

                            <td>
                              <span
                                className={`status ${
                                  order.status === "Completed"
                                    ? "completed"
                                    : "pending"
                                }`}
                              >
                                {order.status}
                              </span>
                            </td>

                            <td className="order-time">
                              {order.date || ""}
                              <br />
                              {order.time || ""}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <footer className="page-footer">
                <span>
                  © 2026 BHARATT. Every Voice Deserves to Be
                  Understood.
                </span>

                <span>Built for local businesses in India.</span>
              </footer>
            </>
          )}

          {/* ==========================================
              NEW ORDER
          ========================================== */}

          {activePage === "New Order" && (
            <section className="new-order-page">
              <div className="order-page-heading">
                <div>
                  <h1>New Customer Order</h1>
                  <p>
                    Create an order by selecting products and
                    quantities.
                  </p>
                </div>

                <div className="order-heading-actions">
                  <button
                    className="cancel-order-button"
                    onClick={cancelOrder}
                    disabled={orderItems.length === 0}
                  >
                    <X size={16} />
                    Cancel Order
                  </button>

                  <button
                    className="secondary-button"
                    onClick={() => {
                      if (recognitionRef.current) {
                        recognitionRef.current.abort();
                        recognitionRef.current = null;
                      }

                      window.speechSynthesis?.cancel();

                      setIsListening(false);
                      setCustomerName("");
                      setOrderItems([]);
                      setOrderMessage("");
                      setBillGenerated(false);
                      setGeneratedOrder(null);
                      setVoiceTranscript("");
                      setVoiceError("");
                    }}
                  >
                    Clear Order
                  </button>
                </div>
              </div>

              <div className="order-workspace">
                <div className="order-left-column">
                  <div className="order-panel">
                    <h2>Customer Details</h2>

                    <label>Customer Name</label>

                    <input
                      type="text"
                      placeholder="Enter customer name"
                      value={customerName}
                      onChange={(event) =>
                        setCustomerName(event.target.value)
                      }
                    />

                    <p className="selected-language">
                      Order Language: <strong>{language}</strong>
                    </p>
                  </div>

                  <div className="order-panel voice-order-panel">
                    <div className="voice-panel-icon">
                      <Mic size={26} />
                    </div>

                    <div className="voice-panel-content">
                      <h2>Voice Order</h2>

                      <p>
                        Speak your customer's order in your preferred
                        language.
                      </p>

                      <button
                        className={`start-voice-button ${
                          isListening ? "listening" : ""
                        }`}
                        onClick={
                          isListening
                            ? stopVoiceRecognition
                            : startVoiceRecognition
                        }
                      >
                        <Mic size={18} />
                        {isListening
                          ? "Stop Listening"
                          : "Start Speaking"}
                      </button>

                      {isListening && (
                        <p className="listening-status">
                          Listening... Speak now.
                        </p>
                      )}

                      {voiceError && (
                        <p className="voice-error">
                          {voiceError}
                        </p>
                      )}

                      {voiceTranscript && (
                        <div className="voice-transcript">
                          <strong>Recognised Speech</strong>
                          <p>{voiceTranscript}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="order-panel">
                    <h2>Quick Add Products</h2>

                    <p className="panel-description">
                      Select products to add them to the customer's
                      order.
                    </p>

                    {productLoading ? (
                      <p className="panel-description">
                        Loading products from database...
                      </p>
                    ) : productCatalogue.length === 0 ? (
                      <p className="panel-description">
                        No products are available. Add products from the Products page.
                      </p>
                    ) : (
                    <div className="product-selection-grid">
                      {productCatalogue.map((product) => (
                        <div
                          className="select-product-card"
                          key={product.id}
                        >
                          <div>
                            <h3>{product.name}</h3>
                            <p>{product.category}</p>

                            <strong>
                              ₹{product.price} / {product.unit}
                            </strong>
                          </div>

                          <button
                            className="add-product-button"
                            onClick={() => addProduct(product)}
                            aria-label={`Add ${product.name}`}
                          >
                            <Plus size={18} />
                          </button>
                        </div>
                      ))}
                    </div>
                    )}
                  </div>
                </div>

                <div className="order-panel order-summary-panel">
                  <h2>Order Summary</h2>

                  {orderItems.length === 0 ? (
                    <div className="empty-order-state">
                      <ShoppingCart size={35} />
                      <h3>No products added</h3>
                      <p>
                        Select products from the list to create an
                        order.
                      </p>
                    </div>
                  ) : (
                    <div className="order-items-list">
                      {orderItems.map((item) => (
                        <div
                          className="order-item"
                          key={item.id}
                        >
                          <div className="order-item-details">
                            <h3>{item.name}</h3>
                            <p>
                              ₹{item.price} / {item.unit}
                            </p>
                          </div>

                          <div className="quantity-controls">
                            <button
                              onClick={() =>
                                changeQuantity(item.id, -1)
                              }
                              aria-label={`Decrease ${item.name} quantity`}
                            >
                              <Minus size={14} />
                            </button>

                            <span>{item.quantity}</span>

                            <button
                              onClick={() =>
                                changeQuantity(item.id, 1)
                              }
                              aria-label={`Increase ${item.name} quantity`}
                            >
                              <Plus size={14} />
                            </button>
                          </div>

                          <strong className="item-total">
                            ₹{item.price * item.quantity}
                          </strong>

                          <button
                            className="remove-item-button"
                            onClick={() => removeProduct(item.id)}
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="bill-calculation">
                    <div>
                      <span>Subtotal</span>
                      <strong>₹{totalAmount.toFixed(2)}</strong>
                    </div>

                    <div>
                      <span>Additional Charges</span>
                      <strong>₹0.00</strong>
                    </div>

                    <div className="grand-total">
                      <span>Total Amount</span>
                      <strong>₹{totalAmount.toFixed(2)}</strong>
                    </div>
                  </div>

                  <button
                    className="generate-bill-button"
                    onClick={generateBill}
                    disabled={
                      orderItems.length === 0 ||
                      billGenerated ||
                      isGeneratingBill
                    }
                  >
                    <CheckCircle2 size={18} />
                    {isGeneratingBill
                      ? "Saving Bill..."
                      : billGenerated
                        ? "Bill Generated"
                        : "Generate Bill"}
                  </button>

                  {orderMessage && (
                    <p className="order-message">
                      {orderMessage}
                    </p>
                  )}

                  {billGenerated && (
                    <div className="generated-bill">
                      <h3>Bill Generated Successfully</h3>

                      <p>
                        Customer:{" "}
                        {customerName || "Walk-in Customer"}
                      </p>

                      <p>Total Items: {orderItems.length}</p>

                      {generatedOrder?.id && (
                        <p>Order ID: {generatedOrder.id}</p>
                      )}

                      <strong>
                        Total: ₹
                        {Number(generatedOrder?.amount ?? totalAmount).toFixed(2)}
                      </strong>

                      <p className="bill-note">
                        Demo bill only. No payment has been
                        collected.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* ==========================================
              PRODUCTS
          ========================================== */}

          {activePage === "Products" && (
            <section className="products-page">
              <div className="products-heading">
                <div>
                  <span className="welcome-label">
                    STORE INVENTORY
                  </span>

                  <h1>Product Catalogue</h1>

                  <p>
                    Manage your store products, prices and
                    categories.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={openAddProductForm}
                >
                  <Plus size={18} />
                  Add Product
                </button>
              </div>

              <div className="products-overview">
                <div className="product-overview-card">
                  <Package size={22} />

                  <div>
                    <strong>{productCatalogue.length}</strong>
                    <span>Total Products</span>
                  </div>
                </div>

                <div className="product-overview-card">
                  <Languages size={22} />

                  <div>
                    <strong>{productCategories.length - 1}</strong>
                    <span>Categories</span>
                  </div>
                </div>
              </div>

              <div className="products-panel">
                <div className="products-toolbar">
                  <div className="product-search">
                    <Search size={18} />

                    <input
                      type="search"
                      placeholder="Search products or aliases..."
                      value={searchQuery}
                      onChange={(event) =>
                        setSearchQuery(event.target.value)
                      }
                    />
                  </div>

                  <select
                    value={productCategory}
                    onChange={(event) =>
                      setProductCategory(event.target.value)
                    }
                    aria-label="Filter products by category"
                  >
                    {productCategories.map((category) => (
                      <option key={category} value={category}>
                        {category === "All"
                          ? "All Categories"
                          : category}
                      </option>
                    ))}
                  </select>
                </div>

                {showProductForm && (
                  <form
                    className="product-form"
                    onSubmit={saveProduct}
                  >
                    <div className="product-form-heading">
                      <h2>
                        {editingProduct
                          ? "Edit Product"
                          : "Add New Product"}
                      </h2>

                      <button
                        type="button"
                        className="remove-item-button"
                        onClick={resetProductForm}
                        aria-label="Close form"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <div className="product-form-grid">
                      <label>
                        Product Name

                        <input
                          required
                          maxLength={60}
                          value={productForm.name}
                          onChange={(event) =>
                            setProductForm({
                              ...productForm,
                              name: event.target.value,
                            })
                          }
                          placeholder="Example: Rice"
                        />
                      </label>

                      <label>
                        Category

                        <input
                          required
                          maxLength={40}
                          value={productForm.category}
                          onChange={(event) =>
                            setProductForm({
                              ...productForm,
                              category: event.target.value,
                            })
                          }
                          placeholder="Example: Grains"
                        />
                      </label>

                      <label>
                        Price (₹)

                        <input
                          required
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={productForm.price}
                          onChange={(event) =>
                            setProductForm({
                              ...productForm,
                              price: event.target.value,
                            })
                          }
                          placeholder="Enter price"
                        />
                      </label>

                      <label>
                        Measurement Unit

                        <select
                          value={productForm.unit}
                          onChange={(event) =>
                            setProductForm({
                              ...productForm,
                              unit: event.target.value,
                            })
                          }
                        >
                          <option value="kg">Kilogram (kg)</option>
                          <option value="L">Litre</option>
                        </select>
                      </label>

                      <label className="product-alias-field">
                        Voice Recognition Aliases

                        <input
                          value={productForm.aliases}
                          onChange={(event) =>
                            setProductForm({
                              ...productForm,
                              aliases: event.target.value,
                            })
                          }
                          placeholder="Tur Dal, Kandi Pappu"
                        />

                        <span>
                          Separate aliases with commas.
                        </span>
                      </label>
                    </div>

                    <div className="product-form-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={resetProductForm}
                      >
                        Cancel
                      </button>

                      <button
                        type="submit"
                        className="primary-button"
                      >
                        <CheckCircle2 size={17} />

                        {editingProduct
                          ? "Save Changes"
                          : "Add Product"}
                      </button>
                    </div>
                  </form>
                )}

                {productLoading && (
                  <p className="products-empty">Loading products from database...</p>
                )}
                {productError && (
                  <p className="voice-error">{productError}</p>
                )}

                <div className="products-grid">
                  {filteredProducts.length === 0 ? (
                    <div className="products-empty">
                      <Package size={35} />

                      <h3>No products found</h3>

                      <p>
                        Try a different search or category.
                      </p>
                    </div>
                  ) : (
                    filteredProducts.map((product) => (
                      <article
                        className="catalogue-product-card"
                        key={product.id}
                      >
                        <div className="catalogue-product-top">
                          <div className="catalogue-product-icon">
                            <Package size={23} />
                          </div>

                          <span className="product-category-tag">
                            {product.category}
                          </span>
                        </div>

                        <h3>{product.name}</h3>

                        <p className="product-aliases">
                          {(product.aliases || []).length
                            ? `Also known as: ${product.aliases.join(", ")}`
                            : "No additional voice aliases"}
                        </p>

                        <div className="catalogue-product-bottom">
                          <strong>
                            ₹{product.price}{" "}
                            <span>/ {product.unit}</span>
                          </strong>

                          <div className="catalogue-product-actions">
                            <button
                              type="button"
                              onClick={() =>
                                openEditProductForm(product)
                              }
                              aria-label={`Edit ${product.name}`}
                              title="Edit product"
                            >
                              <Settings size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                deleteProduct(product)
                              }
                              aria-label={`Delete ${product.name}`}
                              title="Delete product"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))
                  )}
                </div>

                <p className="products-result-count">
                  Showing {filteredProducts.length} of{" "}
                  {productCatalogue.length} products
                </p>
              </div>
            </section>
          )}

          {/* ==========================================
              LANGUAGES
          ========================================== */}

          {activePage === "Languages" && (
            <section className="languages-page">
              <div className="languages-heading">
                <div>
                  <span className="welcome-label">
                    VOICE PREFERENCES
                  </span>

                  <h1>Choose Your Language</h1>

                  <p>
                    Select the language you want to use when speaking
                    with BHARATT.
                  </p>
                </div>

                <div className="language-current-pill">
                  <Languages size={17} />
                  Current: <strong>{language}</strong>
                </div>
              </div>

              <div className="language-info-banner">
                <div className="language-info-icon">
                  <Mic size={21} />
                </div>

                <div>
                  <strong>
                    Speak naturally in your preferred language
                  </strong>

                  <p>
                    Your selection is used for the browser's speech
                    recognition locale and BHARATT's spoken order
                    confirmation. Recognition quality can vary by
                    browser and device.
                  </p>
                </div>
              </div>

              <div className="language-cards-grid">
                {[
                  {
                    name: "English",
                    native: "English",
                    code: "en-IN",
                    region: "India",
                  },
                  {
                    name: "Telugu",
                    native: "తెలుగు",
                    code: "te-IN",
                    region: "Andhra Pradesh & Telangana",
                  },
                  {
                    name: "Hindi",
                    native: "हिन्दी",
                    code: "hi-IN",
                    region: "India",
                  },
                  {
                    name: "Tamil",
                    native: "தமிழ்",
                    code: "ta-IN",
                    region: "Tamil Nadu",
                  },
                  {
                    name: "Kannada",
                    native: "ಕನ್ನಡ",
                    code: "kn-IN",
                    region: "Karnataka",
                  },
                  {
                    name: "Malayalam",
                    native: "മലയാളം",
                    code: "ml-IN",
                    region: "Kerala",
                  },
                ].map((item) => (
                  <article
                    className={`language-card ${
                      language === item.name
                        ? "language-card-active"
                        : ""
                    }`}
                    key={item.name}
                  >
                    <div className="language-card-top">
                      <div className="language-symbol">
                        <Languages size={22} />
                      </div>

                      {language === item.name && (
                        <span className="language-selected-tag">
                          <CheckCircle2 size={14} />
                          Selected
                        </span>
                      )}
                    </div>

                    <h2>{item.native}</h2>

                    <p className="language-english-name">
                      {item.name}
                    </p>

                    <div className="language-card-meta">
                      <span>Locale</span>
                      <strong>{item.code}</strong>
                    </div>

                    <div className="language-card-meta">
                      <span>Primary region</span>
                      <strong>{item.region}</strong>
                    </div>

                    <button
                      type="button"
                      className={
                        language === item.name
                          ? "language-current-button"
                          : "language-select-button"
                      }
                      onClick={() => changeLanguage(item.code)}
                      disabled={language === item.name}
                    >
                      {language === item.name
                        ? "Current language"
                        : "Set as preferred"}
                    </button>
                  </article>
                ))}
              </div>

              <p className="language-page-note">
                Language preference applies to new voice orders. The
                browser or device must support the selected speech
                locale.
              </p>
            </section>
          )}

          {/* ==========================================
              HELP
          ========================================== */}

          {activePage === "Help" && (
            <section className="help-page">
              <div className="help-page-heading">
                <div>
                  <span className="welcome-label">
                    BHARATT SUPPORT
                  </span>

                  <h1>How can we help?</h1>

                  <p>
                    Quick guidance for managing orders and using
                    voice features in your store.
                  </p>
                </div>

                <div className="help-heading-icon">
                  <CircleHelp size={30} />
                </div>
              </div>

              <div className="help-quick-grid">
                <article className="help-quick-card">
                  <div className="help-quick-icon">
                    <Mic size={21} />
                  </div>

                  <h2>Voice ordering</h2>

                  <p>
                    Choose a language, start speaking, and review
                    the recognized items before generating a bill.
                  </p>

                  <button
                    type="button"
                    onClick={() => navigateTo("New Order")}
                  >
                    Go to New Order <ArrowUpRight size={15} />
                  </button>
                </article>

                <article className="help-quick-card">
                  <div className="help-quick-icon">
                    <Package size={21} />
                  </div>

                  <h2>Manage products</h2>

                  <p>
                    Add products, update prices and units, and
                    maintain voice aliases for familiar product
                    names.
                  </p>

                  <button
                    type="button"
                    onClick={() => navigateTo("Products")}
                  >
                    Open Products <ArrowUpRight size={15} />
                  </button>
                </article>

                <article className="help-quick-card">
                  <div className="help-quick-icon">
                    <Languages size={21} />
                  </div>

                  <h2>Language preferences</h2>

                  <p>
                    Select one of the six supported interface and
                    speech-recognition language options.
                  </p>

                  <button
                    type="button"
                    onClick={() => navigateTo("Languages")}
                  >
                    Choose language <ArrowUpRight size={15} />
                  </button>
                </article>
              </div>

              <section className="help-guide-panel">
                <div className="help-section-title">
                  <div>
                    <h2>Frequently asked questions</h2>

                    <p>
                      Answers to common questions about the current
                      prototype.
                    </p>
                  </div>
                </div>

                {[
                  {
                    q: "How do I create a voice order?",
                    a: "Open New Order, enter the customer name if needed, choose the order language, and select Start Speaking. Review the recognized products and quantities, correct anything necessary, and then generate the bill.",
                  },
                  {
                    q: "What if a product is not recognized?",
                    a: "Add the product in the Products page. You can also add familiar spoken names as comma-separated aliases so the voice-order matching can look for those names.",
                  },
                  {
                    q: "Can I change a product price?",
                    a: "Yes. Open Products, choose the edit action on the product card, update its price or unit, and save the changes. Product changes are sent to the BHARATT backend and stored in the database.",
                  },
                  {
                    q: "Which languages are available?",
                    a: "The page currently offers English, Telugu, Hindi, Tamil, Kannada and Malayalam. Actual speech recognition support and accuracy depend on the browser and device.",
                  },
                  {
                    q: "Are orders and settings saved permanently?",
                    a: "Orders and product catalogue records are loaded from and saved to the BHARATT backend database. Language selection and workspace settings are currently held in frontend state and may reset when the page is refreshed.",
                  },
                ].map((item, index) => (
                  <div
                    className={`help-faq-item ${
                      openHelpTopic === index ? "open" : ""
                    }`}
                    key={item.q}
                  >
                    <button
                      type="button"
                      className="help-faq-question"
                      onClick={() =>
                        setOpenHelpTopic(
                          openHelpTopic === index ? -1 : index
                        )
                      }
                      aria-expanded={openHelpTopic === index}
                    >
                      <span>{item.q}</span>
                      <ChevronDown size={18} />
                    </button>

                    {openHelpTopic === index && (
                      <p className="help-faq-answer">
                        {item.a}
                      </p>
                    )}
                  </div>
                ))}
              </section>

              <div className="help-prototype-note">
                <CircleHelp size={18} />

                <p>
                  <strong>Need more assistance?</strong>
                  <br />
                  This prototype does not yet include a live support
                  or ticketing service. Use the guidance above to
                  explore the available features.
                </p>
              </div>
            </section>
          )}

          {/* ==========================================
              SETTINGS
          ========================================== */}

          {activePage === "Settings" && (
            <section className="settings-page">
              <div className="settings-heading">
                <div>
                  <span className="welcome-label">
                    WORKSPACE PREFERENCES
                  </span>

                  <h1>Settings</h1>

                  <p>
                    Manage your store profile and BHARATT voice-order
                    preferences.
                  </p>
                </div>

                <span className="settings-status">
                  <CheckCircle2 size={15} />
                  Changes apply immediately
                </span>
              </div>

              <div className="settings-grid">
                <section className="settings-card">
                  <div className="settings-card-heading">
                    <div className="settings-icon">
                      <Store size={20} />
                    </div>

                    <div>
                      <h2>Store Profile</h2>

                      <p>
                        Basic information shown in your workspace.
                      </p>
                    </div>
                  </div>

                  <label className="settings-field">
                    Store name

                    <input
                      value={storeName}
                      maxLength={60}
                      onChange={(event) =>
                        setStoreName(event.target.value)
                      }
                      placeholder="Enter store name"
                    />
                  </label>

                  <label className="settings-field">
                    Owner display name

                    <input
                      value={ownerName}
                      maxLength={60}
                      onChange={(event) =>
                        setOwnerName(event.target.value)
                      }
                      placeholder="Enter owner name"
                    />
                  </label>
                </section>

                <section className="settings-card">
                  <div className="settings-card-heading">
                    <div className="settings-icon">
                      <Mic size={20} />
                    </div>

                    <div>
                      <h2>Voice & Orders</h2>

                      <p>
                        Choose how BHARATT handles voice-order
                        interactions.
                      </p>
                    </div>
                  </div>

                  <div className="settings-current-language">
                    <span>Preferred language</span>
                    <strong>{language}</strong>

                    <button
                      type="button"
                      onClick={() => navigateTo("Languages")}
                    >
                      Change
                    </button>
                  </div>

                  <label className="settings-toggle">
                    <span>
                      <strong>Speak order summary</strong>

                      <small>
                        Read the recognized items and total aloud
                        after processing.
                      </small>
                    </span>

                    <input
                      type="checkbox"
                      checked={autoSpeakSummary}
                      onChange={(event) =>
                        setAutoSpeakSummary(event.target.checked)
                      }
                    />
                  </label>

                  <label className="settings-toggle">
                    <span>
                      <strong>
                        Confirm before generating bill
                      </strong>

                      <small>
                        Keep the bill action as a deliberate
                        shopkeeper step.
                      </small>
                    </span>

                    <input
                      type="checkbox"
                      checked={confirmBeforeBill}
                      onChange={(event) =>
                        setConfirmBeforeBill(event.target.checked)
                      }
                    />
                  </label>
                </section>

                <section className="settings-card">
                  <div className="settings-card-heading">
                    <div className="settings-icon">
                      <Bell size={20} />
                    </div>

                    <div>
                      <h2>Notifications</h2>

                      <p>
                        Control in-app notification indicators.
                      </p>
                    </div>
                  </div>

                  <label className="settings-toggle">
                    <span>
                      <strong>
                        Show notification indicator
                      </strong>

                      <small>
                        Display the notification dot in the top bar.
                      </small>
                    </span>

                    <input
                      type="checkbox"
                      checked={notificationsEnabled}
                      onChange={(event) =>
                        setNotificationsEnabled(
                          event.target.checked
                        )
                      }
                    />
                  </label>
                </section>

                <section className="settings-card">
                  <div className="settings-card-heading">
                    <div className="settings-icon">
                      <Settings size={20} />
                    </div>

                    <div>
                      <h2>Display</h2>

                      <p>
                        Adjust the workspace appearance.
                      </p>
                    </div>
                  </div>

                  <label className="settings-toggle">
                    <span>
                      <strong>Compact workspace</strong>

                      <small>
                        Reduce spacing between workspace sections.
                      </small>
                    </span>

                    <input
                      type="checkbox"
                      checked={compactLayout}
                      onChange={(event) =>
                        setCompactLayout(event.target.checked)
                      }
                    />
                  </label>

                  <p className="settings-note">
                    Store profile and workspace preferences are currently
                    held in frontend state and may reset when the page
                    is refreshed. Products and orders are saved through
                    the backend database.
                  </p>
                </section>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;